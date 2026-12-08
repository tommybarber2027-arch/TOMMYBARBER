        // PAYROLL & ATTENDANCE HELPERS
        function calcLateMinutes(shiftStart, checkInTime) {
            if (!shiftStart || !checkInTime) return 0;
            const [sh, sm] = shiftStart.split(':').map(Number);
            const [ch, cm] = checkInTime.split(':').map(Number);
            const diff = (ch * 60 + cm) - (sh * 60 + sm);
            return diff > 0 ? diff : 0;
        }

        function getStaffMonthlyAttendance(staffId) {
            const monthPrefix = payrollMonth;
            const records = appState.attendanceRecords || {};
            let earlyMin = 0, present = 0, absent = 0, absentNoNotice = 0, lateMinutes = 0, chargeMinutes = 0, lateDays = 0, workMinutes = 0;
            const st0 = appState.barbers.find(b => b.id === staffId);
            if ((st0 && st0.att === false) || (typeof featOff === 'function' && featOff('attendance'))) return { present: 0, absent: 0, absentNoNotice: 0, lateMinutes: 0, chargeMinutes: 0, lateDays: 0, workMinutes: 0, earlyMin: 0 };
            const eg = earlyGraceOf(st0);
            const live = appState.attendanceLog || {};
            // تبويب الحضور (attendanceLog) هو المصدر الأساسي؛ السجل القديم بيتحسب بس للأيام اللي مش مسجلة فيه
            Object.keys(live).forEach(dateKey => {
                const r = dateKey.startsWith(monthPrefix) && live[dateKey] && live[dateKey][staffId]; if (!r || !r.st) return;
                if (r.st === 'absent') { absent++; if (r.noNotice) absentNoNotice++; return; }
                present++;
                const late = r.in ? calcLateMinutes((st0 && st0.shiftStart) || '12:00', r.in) : 0;
                lateMinutes += late; chargeMinutes += chargeMin(late, st0); if (late > 0) lateDays++;
                if (r.in && r.out) { let d = toMin(r.out) - toMin(r.in); if (d < 0) d += 1440; workMinutes += d; }
                if (r.out && st0 && st0.shiftEnd) {
                    const S = toMin(st0.shiftStart || '12:00'); let E = toMin(st0.shiftEnd), O = toMin(r.out); if (E <= S) E += 1440; if (O < S - 120) O += 1440;
                    if (O < E) { const diff = E - O; if (diff > eg) earlyMin += (appState.salonInfo.lateMode === 'excess') ? diff - eg : diff; }
                }
            });
            Object.entries(records).forEach(([dateKey, dayMap]) => {
                if (live[dateKey] && live[dateKey][staffId] && live[dateKey][staffId].st) return;
                if (dateKey.startsWith(monthPrefix) && dayMap && dayMap[staffId]) {
                    const r = dayMap[staffId];
                    if (r.status === 'present') {
                        present++; workMinutes += workedMin(r);
                        lateMinutes += Number(r.lateMinutes || 0);
                        const em = Number(r.earlyMinutes || 0); if (em > eg) earlyMin += (appState.salonInfo.lateMode === 'excess') ? em - eg : em;
                        chargeMinutes += chargeMin(Number(r.lateMinutes || 0), st0);
                        if (r.lateMinutes > 0) lateDays++;
                    } else if (r.status === 'absent') {
                        absent++; if (r.noNotice) absentNoNotice++;
                    }
                }
            });
            return { present, absent, absentNoNotice, lateMinutes, chargeMinutes, lateDays, workMinutes, earlyMin };
        }

        function calculateStaffPayroll(staff, filteredInvoices) {
            const payType = staff.payType || 'commission';
            // من لا يُفترض أن يكون له راتب أساسي حسب نظام أجره (نسبة فقط / بدون راتب أو عمولة / إيجار كرسي): نتجاهل أي قيمة قديمة متبقية في baseSalary حتى لا تُحتسب له أو تظهر في أي تقرير
            const baseSalary = (payType === 'none' || payType === 'commission' || payType === 'rent') ? 0 : Number(staff.baseSalary || 0);
            const pct = payType === 'none' ? 0 : Number(staff.commissionPct || 0);
            const skinPct = Number(staff.skinPct || 0);
            const lateHourRate = Number(staff.lateHourRate || 20);
            const att = getStaffMonthlyAttendance(staff.id);   // الغياب والتأخير الفعليين للشهر المختار (كانت أصفار فمكانش بيتخصم حاجة)
            const absentDays = att.absent;
            const lateHours = Number((att.chargeMinutes / 60).toFixed(2));

            const staffInvs = filteredInvoices.filter(i => i.barberId === staff.id);
            let regularSales = 0, careSales = 0, prodSales = 0, prodComm = 0;

            // المنتجات: العمولة لمن باع (it.sellerId) وإلا لصاحب الفاتورة. sellerId فاضي = المحل (من غير عمولة)
            filteredInvoices.forEach(inv => (inv.items || []).forEach(it => {
                if (it.kind !== 'product' || (it.sellerId !== undefined ? it.sellerId : inv.barberId) !== staff.id) return;
                const lt = it.price * it.qty * invFactor(inv); prodSales += lt; prodComm += lt * (it.commPct !== undefined && it.commPct !== '' ? Number(it.commPct) : Number(appState.prodCommPct || 0)) / 100;
            }));
            // الخدمات: العمولة لمن نفّذ (it.doerId وإلا صاحب الفاتورة). نسبة المنفذ: اللي اتكتبت بالإيد في الفاتورة (doerPct) ثم نسبة الخدمة نفسها (commPct) ثم نسبة الموظف حسب نظامه.
            // ولو المنفّذ غير البائع: البائع ياخد مكافأة تقنيع بالإيد (sellKind: amt = مبلغ ثابت / pct = نسبة) من غير ما نفترض حاجة.
            let sellComm = 0, regularComm = 0, careComm = 0, rentShare = 0, rentDays = 0, rentOwed = 0; const revByDay = {};
            const staffDefault = care => (payType === 'commission' || payType === 'both') ? (care ? (skinPct > 0 ? skinPct : pct) : pct) : 0;
            filteredInvoices.forEach(inv => (inv.items || []).forEach(it => {
                if (it.category === 'cat_cafe' || it.kind === 'product' || it.noComm) return;
                const doer = it.doerId || inv.barberId, f = invFactor(inv), lineTotal = it.price * it.qty * f;
                if (doer === staff.id) {
                    const care = isCareCat(it.category);
                    let p = (it.doerPct !== undefined && it.doerPct !== '' && it.doerPct !== null) ? Number(it.doerPct)
                        : (it.commPct !== undefined && it.commPct !== '' && it.commPct !== null && (payType === 'commission' || payType === 'both')) ? Number(it.commPct) : staffDefault(care);
                    if (payType === 'none') p = 0;
                    if (payType === 'rent') { revByDay[inv.date || ''] = (revByDay[inv.date || ''] || 0) + lineTotal; p = 0; }   // إيجار كرسي: إيراده كله بتاعه ناقص حصة الصالون
                    if (care) { careSales += lineTotal; careComm += lineTotal * p / 100; } else { regularSales += lineTotal; regularComm += lineTotal * p / 100; }
                }
                if (it.doerId && it.doerId !== inv.barberId && inv.barberId === staff.id && payType !== 'none') {
                    const v = Number(it.sellVal || 0);
                    if (v > 0) sellComm += it.sellKind === 'pct' ? lineTotal * v / 100 : v * (it.qty || 1);
                }
            }));

            if (payType === 'rent') {
                // أيام الشغل = أيام فيها فواتير له + أيام حضور مسجّلة. حصة الصالون كل يوم: نسبة من إيراد اليوم / مبلغ ثابت / الأعلى بينهم
                const days = new Set(Object.keys(revByDay).filter(Boolean)), lg = appState.attendanceLog || {};
                if (staff.att !== false) Object.keys(lg).forEach(d => { if (d.startsWith(payrollMonth) && lg[d] && lg[d][staff.id] && lg[d][staff.id].st === 'present') days.add(d); });
                const mode = staff.rentMode || 'pct', rp = Number(staff.rentPct || 0), rd = Number(staff.rentDaily || 0); let earn = 0;
                days.forEach(d => { const rev = revByDay[d] || 0, byPct = rev * rp / 100, sh = mode === 'daily' ? rd : mode === 'max' ? Math.max(rd, byPct) : byPct; rentShare += sh; earn += rev - sh; });
                rentDays = days.size; regularComm = Math.max(0, earn); rentOwed = Math.max(0, -earn);
            }

            const totalSales = regularSales + careSales + prodSales;
            const totalComm = payType === 'none' ? 0 : Number((regularComm + careComm + prodComm + sellComm).toFixed(2));

            const dailyRate = baseSalary > 0 ? (baseSalary / 30) : 0;
            const absentNoNotice = att.absentNoNotice || 0, absentWithNotice = absentDays - absentNoNotice;
            // كل يوم غياب من غير إذن بيتخصم بمضاعف الغياب (افتراضي 2×)؛ والغياب بإذن زي ما هو (1×)
            const absenceDedWithNotice = Math.round(dailyRate * absentWithNotice);
            const absenceDedNoNotice = Math.round(dailyRate * absentNoNotice * absentMult());
            const absenceDeduction = absenceDedWithNotice + absenceDedNoNotice;
            const noTime = payType === 'commission' || !(baseSalary > 0);   // من يأخذ نسبة فقط: لا يوجد خصم غياب/تأخير/انصراف
            const lateDeduction = (!noTime && appState.salonInfo.lateDeduct === 'auto') ? lateDeductionAmount(att.chargeMinutes, lateHourRate) : 0;
            const sS = toMin(staff.shiftStart || '12:00'); let sE = staff.shiftEnd ? toMin(staff.shiftEnd) : null; if (sE !== null && sE <= sS) sE += 1440;
            const shiftLen = sE !== null ? (sE - sS) : 0, earlyMin = att.earlyMin || 0;
            const earlyDeduction = (appState.salonInfo.earlyDeduct === 'off' || !(shiftLen > 0) || !(dailyRate > 0)) ? 0 : Math.round(dailyRate * Math.min(earlyMin, shiftLen) / shiftLen);
            const totalTimeDeduction = absenceDeduction + lateDeduction + earlyDeduction;
            const netBaseSalary = Math.max(0, baseSalary - totalTimeDeduction);

            const advancesTotal = (typeof finAdvTotal === 'function') ? finAdvTotal(staff.id, payrollMonth) : 0;
            // خصم التأخير اللي اتسجل فعلاً بزرار "اخصم التأخير" (بيتسجل كسلفة بمعرّف ثابت) - بنفصله عن باقي السلف عشان يبان لوحده
            const lateDedPosted = (appState.advances || []).filter(a => a.id === 'adv-late-' + staff.id + '-' + payrollMonth).reduce((s, a) => s + Number(a.amount || 0), 0);
            const advancesOnly = Math.max(0, advancesTotal - lateDedPosted);

            const adj = (appState.payAdj || []).filter(a => a.staffId === staff.id && (a.date || '').startsWith(payrollMonth));
            const bonusTotal = adj.filter(a => a.kind === 'bonus').reduce((t, a) => t + Number(a.amount || 0), 0), penaltyTotal = adj.filter(a => a.kind === 'penalty').reduce((t, a) => t + Number(a.amount || 0), 0);
            // عمولة سُحبت نقدًا مقدّمًا (زر "سحب عمولة" - مفهوم منفصل تمامًا عن السلف): تُخصم من رصيد عمولته فورًا حتى لا تُحتسب له مرة أخرى في نهاية الشهر.
            // المبلغ المسحوب يُحتسب كاملاً دائمًا (بلا تقييد بالعمولة الحالية)، لأن النقد خرج فعلاً؛ لو تغيّرت الفواتير بعد السحب (حذف أو تعديل) يظهر الفرق في الصافي المستحق بدل أن يُشطب من الخصم.
            const commWithdrawn = Number((appState.commWithdrawals || []).filter(a => a.staffId === staff.id && (a.date || '').startsWith(payrollMonth)).reduce((s, a) => s + Number(a.amount || 0), 0).toFixed(2));
            // "المتاح للسحب" يُعرض فقط ولا يُستخدم في حساب الصافي، فهو مقيّد بعدم النزول تحت الصفر
            const commRemaining = Math.max(0, Number((totalComm - commWithdrawn).toFixed(2)));
            const netPayable = Math.max(0, Number((netBaseSalary + (totalComm - commWithdrawn) + bonusTotal - penaltyTotal - advancesTotal).toFixed(2)));

            return {
                invCount: staffInvs.length, regularSales, careSales, totalSales, prodSales, prodComm: Number(prodComm.toFixed(2)),
                sellComm: Number(sellComm.toFixed(2)), rentShare: Math.round(rentShare), rentDays, rentOwed: Math.round(rentOwed), regularComm: Number(regularComm.toFixed(2)), careComm: Number(careComm.toFixed(2)), totalComm, commWithdrawn, commRemaining,
                baseSalary, presentDays: att.present, absentDays, absentNoNotice, absentWithNotice, lateMinutes: att.lateMinutes,
                chargeMinutes: att.chargeMinutes, workMinutes: att.workMinutes, lateDays: att.lateDays, lateHours,
                absenceDeduction, absenceDedWithNotice, absenceDedNoNotice, lateDeduction, earlyDeduction, earlyMin, bonusTotal, penaltyTotal, totalTimeDeduction, netBaseSalary, advancesTotal, lateDedPosted, advancesOnly, netPayable,
                dailyRate: Math.round(dailyRate), lateHourRate, absentMult: absentMult(), lateMult: lateMult()
            };
        }
