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
            let earlyMin = 0, present = 0, absent = 0, lateMinutes = 0, chargeMinutes = 0, lateDays = 0, workMinutes = 0;
            const st0 = appState.barbers.find(b => b.id === staffId);
            if (st0 && st0.att === false) return { present: 0, absent: 0, lateMinutes: 0, chargeMinutes: 0, lateDays: 0, workMinutes: 0, earlyMin: 0 };
            const live = appState.attendanceLog || {};
            // تبويب الحضور (attendanceLog) هو المصدر الأساسي؛ السجل القديم بيتحسب بس للأيام اللي مش مسجلة فيه
            Object.keys(live).forEach(dateKey => {
                const r = dateKey.startsWith(monthPrefix) && live[dateKey] && live[dateKey][staffId]; if (!r || !r.st) return;
                if (r.st === 'absent') { absent++; return; }
                present++;
                const late = r.in ? calcLateMinutes((st0 && st0.shiftStart) || '12:00', r.in) : 0;
                lateMinutes += late; chargeMinutes += chargeMin(late, st0); if (late > 0) lateDays++;
                if (r.in && r.out) { let d = toMin(r.out) - toMin(r.in); if (d < 0) d += 1440; workMinutes += d; }
                if (r.out && st0 && st0.shiftEnd) { const S = toMin(st0.shiftStart || '12:00'); let E = toMin(st0.shiftEnd), O = toMin(r.out); if (E <= S) E += 1440; if (O < S - 120) O += 1440; if (O < E) earlyMin += E - O; }
            });
            Object.entries(records).forEach(([dateKey, dayMap]) => {
                if (live[dateKey] && live[dateKey][staffId] && live[dateKey][staffId].st) return;
                if (dateKey.startsWith(monthPrefix) && dayMap && dayMap[staffId]) {
                    const r = dayMap[staffId];
                    if (r.status === 'present') {
                        present++; workMinutes += workedMin(r);
                        lateMinutes += Number(r.lateMinutes || 0);
                        earlyMin += Number(r.earlyMinutes || 0);
                        chargeMinutes += chargeMin(Number(r.lateMinutes || 0), st0);
                        if (r.lateMinutes > 0) lateDays++;
                    } else if (r.status === 'absent') {
                        absent++;
                    }
                }
            });
            return { present, absent, lateMinutes, chargeMinutes, lateDays, workMinutes, earlyMin };
        }

        function calculateStaffPayroll(staff, filteredInvoices) {
            const payType = staff.payType || 'commission';
            const baseSalary = payType === 'none' ? 0 : Number(staff.baseSalary || 0);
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
            staffInvs.forEach(inv => {
                inv.items.forEach(it => {
                    if (it.category === 'cat_cafe') return;
                    const lineTotal = it.price * it.qty * invFactor(inv);
                    if (it.kind === 'product' || it.noComm) return;
                    if (isCareCat(it.category)) careSales += lineTotal;
                    else regularSales += lineTotal;
                });
            });

            const totalSales = regularSales + careSales + prodSales;
            const regularComm = (payType === 'salary' || payType === 'none') ? 0 : (regularSales * pct) / 100;
            const careComm = (payType === 'salary' || payType === 'none') ? 0 : (careSales * (skinPct > 0 ? skinPct : pct)) / 100;
            const totalComm = payType === 'none' ? 0 : Number((regularComm + careComm + prodComm).toFixed(2));

            const dailyRate = baseSalary > 0 ? (baseSalary / 30) : 0;
            const absenceDeduction = Math.round(dailyRate * absentDays);
            const noTime = payType === 'commission' || !(baseSalary > 0);   // اللي بياخد نسبة بس: مفيش خصم غياب/تأخير/انصراف
            const lateDeduction = (!noTime && appState.salonInfo.lateDeduct === 'auto') ? Math.round(lateHours * lateHourRate) : 0;
            const sS = toMin(staff.shiftStart || '12:00'); let sE = staff.shiftEnd ? toMin(staff.shiftEnd) : null; if (sE !== null && sE <= sS) sE += 1440;
            const shiftLen = sE !== null ? (sE - sS) : 0, earlyMin = att.earlyMin || 0;
            const earlyDeduction = (appState.salonInfo.earlyDeduct === 'off' || !(shiftLen > 0) || !(dailyRate > 0)) ? 0 : Math.round(dailyRate * Math.min(earlyMin, shiftLen) / shiftLen);
            const totalTimeDeduction = absenceDeduction + lateDeduction + earlyDeduction;
            const netBaseSalary = Math.max(0, baseSalary - totalTimeDeduction);

            const advancesTotal = (typeof finAdvTotal === 'function') ? finAdvTotal(staff.id, payrollMonth) : 0;

            const adj = (appState.payAdj || []).filter(a => a.staffId === staff.id && (a.date || '').startsWith(payrollMonth));
            const bonusTotal = adj.filter(a => a.kind === 'bonus').reduce((t, a) => t + Number(a.amount || 0), 0), penaltyTotal = adj.filter(a => a.kind === 'penalty').reduce((t, a) => t + Number(a.amount || 0), 0);
            const netPayable = Math.max(0, Number((netBaseSalary + totalComm + bonusTotal - penaltyTotal - advancesTotal).toFixed(2)));

            return {
                invCount: staffInvs.length, regularSales, careSales, totalSales, prodSales, prodComm: Number(prodComm.toFixed(2)),
                regularComm: Number(regularComm.toFixed(2)), careComm: Number(careComm.toFixed(2)), totalComm,
                baseSalary, presentDays: att.present, absentDays, lateMinutes: att.lateMinutes,
                chargeMinutes: att.chargeMinutes, workMinutes: att.workMinutes, lateDays: att.lateDays, lateHours,
                absenceDeduction, lateDeduction, earlyDeduction, earlyMin, bonusTotal, penaltyTotal, totalTimeDeduction, netBaseSalary, advancesTotal, netPayable
            };
        }
