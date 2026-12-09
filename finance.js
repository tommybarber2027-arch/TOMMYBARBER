        // ===================== FINANCE: salon expenses + staff advances/deductions =====================
        let finTab = 'exp', finMonth = '';
        const finMoney = n => Number(n || 0).toLocaleString('en-US') + ' ج.م';
        const finId = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        // calculateStaffPayroll بيحسب السلف والمكافآت والعمولة المسحوبة حسب متغيّر الشهر العام payrollMonth (مش حسب شهر الفواتير الممرّرة له).
        // شاشة الحسابات بتستخدم شهرها الخاص finMonth، واللي ممكن يختلف عن شهر تقرير المرتبات المفتوح في شاشة تانية؛ فلازم نبدّل payrollMonth مؤقتًا لشهر finMonth وقت الحساب هنا، وإلا هتختلط حسابات شهرين مع بعض.
        function finPayroll(staff, invs, month) {
            const orig = payrollMonth;
            try { payrollMonth = month; return calculateStaffPayroll(staff, invs); } finally { payrollMonth = orig; }
        }
        function finAdvTotal(staffId, month) {
            const m = month || finMonth; return (appState.finAdv || []).concat(appState.advances || []).filter(a => a.staffId === staffId && !a.inst && (a.date || '').startsWith(m)).concat((appState.advRepay || []).filter(a => a.staffId === staffId && (a.date || '').startsWith(m))).reduce((s, a) => s + Number(a.amount || 0), 0);
        }
        // رصيد السلف بالتقسيط: المبلغ المأخوذ ناقص ما خُصم منه حتى الآن
        function instBalance(staffId) {
            return (appState.finAdv || []).filter(a => a.staffId === staffId && a.inst).reduce((s, a) => s + Number(a.amount || 0), 0) - (appState.advRepay || []).filter(a => a.staffId === staffId).reduce((s, a) => s + Number(a.amount || 0), 0);
        }
        function instRepayDlg(staffId) {
            const b = appState.barbers.find(x => x.id === staffId), bal = instBalance(staffId); if (!b || bal <= 0) return showToast('لا يوجد رصيد سلفة متبقٍ', 'error');
            askBox('خصم دفعة من سلفة ' + esc(b.name), `<p class="text-gray-300 text-xs">المتبقي من السلفة: <b class="text-gold">${fmt(bal)} ج</b>. الدفعة هتتخصم من مرتب الشهر اللي بتاريخ التسجيل.</p><input id="ir-amt" type="number" min="1" max="${bal}" placeholder="مبلغ الدفعة" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white"><input id="ir-date" type="date" value="${getTodayISO()}" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white">`, d => {
                const amt = Number(d.querySelector('#ir-amt').value), date = d.querySelector('#ir-date').value || getTodayISO();
                if (!(amt > 0) || amt > bal) { showToast('المبلغ يجب أن يكون من 1 إلى ' + bal, 'error'); return false; }
                (appState.advRepay = appState.advRepay || []).unshift({ id: finId(), date, staffId, staffName: b.name, amount: amt, type: 'دفعة من السلفة', note: 'تقسيط سلفة' });
                logAudit(`خصم دفعة سلفة ${amt} من ${b.name}`); saveState(); finRefresh(); showToast('اتخصمت الدفعة، المتبقي ' + fmt(bal - amt));
            }, 'خصم');

        }
        // سحب عمولة: مفهوم منفصل تمامًا عن السلف. الموظف يأخذ نقدًا جزءًا أو كل العمولة التي حقّقها فعلاً، وتُخصم من رصيد عمولته فورًا حتى لا تُحتسب له مرة أخرى في نهاية الشهر.
        // ملاحظة مهمة: المبلغ المتاح للسحب يُحسب دائمًا لشهر المعاملات المعروض (finMonth)، والعملية تُسجَّل بتاريخ داخل هذا الشهر نفسه - حتى لو اختلف الشهر الحالي الفعلي - حتى لا يُحسب السحب لشهر غير الذي ظهر فيه المبلغ المتاح.
        function withdrawCommission(staffId) {
            const b = appState.barbers.find(x => x.id === staffId); if (!b) return;
            const invs = appState.invoices.filter(i => !i.deleted && (i.date || '').startsWith(finMonth));
            const c = finPayroll(b, invs, finMonth), avail = c.commRemaining;
            if (!(avail > 0)) return showToast('لا توجد عمولة متاحة للسحب لهذا الموظف في هذا الشهر', 'error');
            const isCurMonth = finMonth === getTodayISO().slice(0, 7);
            // سحب من شهر سابق لازم يكون من الخزنة فقط: الدرج مرتبط بالشيفت المفتوح حاليًا، ولو اتأرشف الشهر القديم بعدين والشيفت ده لسه مفتوح، هتضيع حركة الخروج من حساب الدرج
            const srcOpts = isCurMonth ? `<option value="drawer">من الدرج</option><option value="vault">من الخزنة</option>` : `<option value="vault">من الخزنة</option>`;
            askBox('سحب عمولة ' + esc(b.name), `<p class="text-gray-300 text-xs">العمولة المتاحة للسحب هذا الشهر: <b class="text-gold">${fmt(avail)} ج</b>. سيُدفع المبلغ له نقدًا الآن، ويُخصم فورًا من رصيد عمولته (وهذا ليس سلفة).</p><input id="cw-amt" type="number" min="1" max="${avail}" value="${avail}" placeholder="المبلغ المسحوب" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white"><input id="cw-note" placeholder="ملاحظة (اختياري)" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white"><select id="cw-src" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white">${srcOpts}</select>`, d => {
                const amt = Number(d.querySelector('#cw-amt').value), note = d.querySelector('#cw-note').value.trim(), src = d.querySelector('#cw-src').value;
                if (!(amt > 0) || amt > avail) { showToast(`المتاح للسحب ${avail} ج.م فقط. لو عايز تدّيه مبلغ زيادة عن كده، سجّله كسلفة منفصلة من قسم السلف`, 'error'); return false; }
                const date = isCurMonth ? getTodayISO() : finMonth + '-28';
                dwCheckDrawer(src, amt, () => {
                    (appState.commWithdrawals = appState.commWithdrawals || []).unshift({ id: finId(), date, staffId, staffName: b.name, amount: amt, note, src, shiftId: src === 'drawer' ? ensureShift().id : '', at: new Date().toISOString() });
                    logAudit(`سحب عمولة ${amt} ج.م نقدًا لـ ${b.name} (من ${src === 'drawer' ? 'الدرج' : 'الخزنة'})`); saveState(); finRefresh(); renderDrawer();
                    // لو تقرير المرتبات (الذي يحتوي على تقرير سحب العمولة المستقل) مفتوح في شاشة أخرى في نفس اللحظة، نحدّثه فورًا
                    try { if (typeof repRenderPayrollGrid === 'function') repRenderPayrollGrid(); if (typeof repRenderCommWGrid === 'function') repRenderCommWGrid(); } catch (e) { console.error(e); }
                    showToast('تم تسجيل سحب العمولة');
                });
            }, 'سحب');
        }
        function ensureNewPerms() {
            appState.finExpenses = appState.finExpenses || []; appState.finAdv = appState.finAdv || []; appState.attendanceLog = appState.attendanceLog || {};
            let ch = false;
            (appState.users || []).forEach(u => {
                u.permissions = u.permissions || {};
                if (u.roleTitle === 'مدير' && u.id !== masterId()) { u.roleTitle = 'إدارة'; ch = true; }   // مدير أساسي واحد بس
                if (u.id === masterId() && (u.displayName !== 'المدير' || u.roleTitle !== 'مدير')) { u.displayName = 'المدير'; u.displayNameEn = 'Admin'; u.roleTitle = 'مدير'; ch = true; }
                if (u.permissions.invDelete === undefined) { u.permissions.invDelete = !!u.permissions.editInvoices; ch = true; }
                if (u.permissions.finEdit === undefined) { u.permissions.finEdit = (u.id === masterId()); ch = true; }
                if (u.permissions.attendance === undefined) { u.permissions.attendance = !!u.permissions.barbers; ch = true; }
                if (u.permissions.drawer === undefined) { u.permissions.drawer = true; ch = true; }
                if (u.permissions.endShift === undefined) { u.permissions.endShift = !!u.permissions.pos; ch = true; }
                if (!appState.permsV2 && u.roleTitle !== 'مدير' && u.permissions.drawer) { u.permissions.drawer = false; ch = true; }
                if (u.permissions.bookings === undefined) { u.permissions.bookings = !!u.permissions.pos; ch = true; }
                if (u.permissions.archive === undefined) { u.permissions.archive = (u.roleTitle === 'مدير'); ch = true; }
                if (u.roleTitle === 'مدير' && (!u.permissions.archive || !u.permissions.bookings)) { u.permissions.archive = u.permissions.bookings = true; ch = true; }
                if (u.permissions.partners === undefined) { u.permissions.partners = (u.roleTitle === 'مدير' || u.roleTitle === 'شريك'); ch = true; }
                if (u.roleTitle === 'مدير' && !u.permissions.partners) { u.permissions.partners = true; ch = true; }
                if (u.permissions.finance === undefined) { u.permissions.finance = !!u.permissions.settings; ch = true; }
            });
            if (!appState.features) { const p = appState.partners || {}; appState.features = { partners: !!((p.list || []).length || (p.exp || []).length || (p.tr || []).length || (p.owed || []).length || (p.ext || []).length) }; ch = true; }   // مرة واحدة: لو فيه بيانات شركاء قديمة الميزة تفضل شغالة
            appState.permsV2 = true;
            if (currentUser) { const u = appState.users.find(x => x.id === currentUser.id); if (u) currentUser.permissions = u.permissions; }
            if (ch) saveState(true);
        }
        function finShow(t) { finTab = t; finRefresh(); }
        function finAddExp() {
            const item = document.getElementById('fe-item').value.trim(), amt = Number(document.getElementById('fe-amt').value), note = document.getElementById('fe-note').value.trim(), date = document.getElementById('fe-date').value || getTodayISO();
            if (!item || !(amt > 0)) { showToast('اكتب البند والمبلغ', 'error'); return; }
            if (date > getTodayISO()) { showToast('يجب أن يكون تاريخ المصروف اليوم أو قبله، لأن المبلغ يخرج الآن', 'error'); return; }
            const src = document.getElementById('fe-src').value;
            dwCheckDrawer(src, amt, () => {
                appState.finExpenses.unshift({ id: finId(), date, item, amount: amt, note, src, shiftId: src === 'drawer' ? ensureShift().id : '', at: new Date().toISOString() });
                logAudit(`مصروف: ${item} ${amt} (من ${src === 'drawer' ? 'الدرج' : 'الخزنة'})`); saveState();
                ['fe-item', 'fe-amt', 'fe-note'].forEach(i => document.getElementById(i).value = ''); finRefresh(); renderDrawer(); showToast('تم تسجيل المصروف');
            });
        }
        function finAddAdv() {
            const b = appState.barbers.find(x => x.id === document.getElementById('fa-staff').value), type = document.getElementById('fa-type').value, amt = Number(document.getElementById('fa-amt').value), note = document.getElementById('fa-note').value.trim(), date = document.getElementById('fa-date').value || getTodayISO();
            if (!b || !(amt > 0)) { showToast('اختار الموظف واكتب المبلغ', 'error'); return; }
            const src = document.getElementById('fa-src').value;
            if (['مكافأة', 'عمولة إضافية', 'جزاء'].includes(type)) {   // بند يُضاف على المرتب فقط، من دون حركة نقدية حالية (يخرج النقد وقت صرف المرتب)
                (appState.payAdj = appState.payAdj || []).unshift({ id: finId(), date, staffId: b.id, staffName: b.name, type, kind: type === 'جزاء' ? 'penalty' : 'bonus', amount: amt, note });
                logAudit(`${type} للموظف ${b.name}: ${amt}`); saveState(); ['fa-amt', 'fa-note'].forEach(i => document.getElementById(i).value = ''); finRefresh(); showToast(type === 'جزاء' ? 'تم التسجيل وسيُخصم من مرتبه' : 'تم التسجيل وستُضاف إلى مرتبه'); return;
            }
            dwCheckDrawer(src, amt, () => {
                appState.finAdv.unshift({ id: finId(), date, staffId: b.id, staffName: b.name, type, inst: type === 'سلفة بالتقسيط', amount: amt, note, src, shiftId: src === 'drawer' ? ensureShift().id : '', at: new Date().toISOString() });
                logAudit(`${type} للموظف ${b.name}: ${amt} (من ${src === 'drawer' ? 'الدرج' : 'الخزنة'})`); saveState();
                ['fa-amt', 'fa-note'].forEach(i => document.getElementById(i).value = ''); finRefresh(); renderDrawer(); showToast('تم التسجيل وسيُخصم من مستحقاته');
            });
        }
        function finDel(kind, id) {
            if (!currentUser?.permissions?.finEdit) { showToast('حذف السجلات المالية محتاج صلاحية خاصة من المدير', 'error'); return; }
            askConfirm('تحذف السجل ده؟', () => { const k = kind === 'exp' ? 'finExpenses' : 'finAdv'; appState[k] = appState[k].filter(x => x.id !== id); if (kind !== 'exp') { appState.advances = (appState.advances || []).filter(x => x.id !== id); appState.payAdj = (appState.payAdj || []).filter(x => x.id !== id); appState.advRepay = (appState.advRepay || []).filter(x => x.id !== id); appState.expenses = (appState.expenses || []).filter(e => e.advId !== id); } saveState(); finRefresh(); }, 'احذف');
        }
        function finDelCommWithdraw(id) {
            if (!currentUser?.permissions?.finEdit) { showToast('حذف السجلات المالية يتطلب صلاحية خاصة من المدير', 'error'); return; }
            const w = (appState.commWithdrawals || []).find(x => x.id === id); if (!w) return;
            askConfirm('هل تريد حذف عملية سحب العمولة هذه؟', () => {
                appState.commWithdrawals = (appState.commWithdrawals || []).filter(x => x.id !== id);
                logAudit(`حذف سحب عمولة ${fmt(w.amount)} ج.م لـ ${w.staffName}`); saveState(); finRefresh(); renderDrawer();
                try { if (typeof repRenderPayrollGrid === 'function') repRenderPayrollGrid(); if (typeof repRenderCommWGrid === 'function') repRenderCommWGrid(); } catch (e) { console.error(e); }
            }, 'احذف');
        }
        function finRefresh() {
            const root = document.getElementById('view-finance'); if (!root) return;
            ensureNewPerms();
            if (!finMonth) finMonth = getTodayISO().slice(0, 7);
            const inp = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white', lbl = 'block text-gray-400 mb-1';
            if (!document.getElementById('fin-body')) {
                root.innerHTML = `<div class="flex flex-wrap items-center gap-2"><h2 class="text-sm font-black text-gold">الحسابات</h2><button id="fin-t-exp" onclick="finShow('exp')" class="set-pill">مصاريف الصالون</button><button id="fin-t-adv" onclick="finShow('adv')" class="set-pill">السلف والخصومات</button><button id="fin-t-vault" onclick="finShow('vault')" class="set-pill">الخزنة</button><input type="month" id="fin-month" onchange="finMonth=this.value||finMonth;finRefresh()" class="bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white text-xs"></div>
                <div id="fin-body"><div id="fin-p-vault" class="space-y-3"></div>
                <div id="fin-p-exp" class="space-y-3"><div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-2 text-xs"><h3 class="text-sm font-black text-white">إضافة مصروف</h3>
                  <div><label class="${lbl}">البند (إيجار، كهرباء، مياه، نت، أدوات...)</label><input id="fe-item" class="${inp}"></div>
                  <div class="grid grid-cols-2 gap-2"><div><label class="${lbl}">المبلغ</label><input id="fe-amt" type="number" min="0" class="${inp}"></div><div><label class="${lbl}">التاريخ</label><input id="fe-date" type="date" class="${inp}"></div></div>
                  <div class="grid grid-cols-2 gap-2"><div><label class="${lbl}">ملاحظات (اختياري)</label><input id="fe-note" class="${inp}"></div><div><label class="${lbl}">تُدفع من</label><select id="fe-src" class="${inp}"><option value="drawer">الدرج</option><option value="vault">الخزنة</option></select></div></div>
                  <button onclick="finAddExp()" class="w-full bg-gold text-black font-black py-2.5 rounded-xl">إضافة المصروف</button></div><div id="fin-exp-list" class="bg-panelbg border border-bordergold rounded-2xl p-4 text-xs"></div></div>
                <div id="fin-p-adv" class="space-y-3"><div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-2 text-xs"><h3 class="text-sm font-black text-white">تسجيل سلفة أو خصم</h3>
                  <div class="grid grid-cols-2 gap-2"><div><label class="${lbl}">الموظف</label><select id="fa-staff" class="${inp}"></select></div><div><label class="${lbl}">النوع</label><select id="fa-type" class="${inp}"><option>سلفة</option><option>خصم</option><option>منتج</option><option>مكافأة</option><option>عمولة إضافية</option><option>جزاء</option><option>سلفة بالتقسيط</option></select></div></div>
                  <div class="grid grid-cols-2 gap-2"><div><label class="${lbl}">المبلغ</label><input id="fa-amt" type="number" min="0" class="${inp}"></div><div><label class="${lbl}">التاريخ</label><input id="fa-date" type="date" class="${inp}"></div></div>
                  <div class="grid grid-cols-2 gap-2"><div><label class="${lbl}">ملاحظات (السبب)</label><input id="fa-note" placeholder="مثلاً: سلفة / خصم بسبب..." class="${inp}"></div><div><label class="${lbl}">تُدفع من</label><select id="fa-src" class="${inp}"><option value="drawer">الدرج</option><option value="vault">الخزنة</option></select></div></div>
                  <button onclick="finAddAdv()" class="w-full bg-gold text-black font-black py-2.5 rounded-xl">تسجيل (بيتخصم من المرتب)</button></div><div id="fin-adv-list" class="space-y-3"></div></div></div>`;
                document.getElementById('fe-date').value = document.getElementById('fa-date').value = getTodayISO();
            }
            document.getElementById('fin-month').value = finMonth;
            const pf = !!currentUser?.permissions?.finance, pv = typeof canVault === 'function' && canVault();
            if (finTab === 'vault' && !pv) finTab = 'exp'; if (finTab !== 'vault' && !pf && pv) finTab = 'vault';
            ['exp', 'adv'].forEach(k => document.getElementById('fin-t-' + k).classList.toggle('hidden', !pf)); document.getElementById('fin-t-vault').classList.toggle('hidden', !pv);
            document.getElementById('fin-p-vault').classList.toggle('hidden', finTab !== 'vault'); document.getElementById('fin-t-vault').classList.toggle('on', finTab === 'vault'); document.getElementById('fin-month').classList.toggle('hidden', finTab === 'vault');
            if (finTab === 'vault') { document.getElementById('fin-t-exp').classList.remove('on'); document.getElementById('fin-t-adv').classList.remove('on'); document.getElementById('fin-p-exp').classList.add('hidden'); document.getElementById('fin-p-adv').classList.add('hidden'); try { renderDrawer(); } catch (e) { } return; }
            document.getElementById('fin-p-exp').classList.toggle('hidden', finTab !== 'exp'); document.getElementById('fin-p-adv').classList.toggle('hidden', finTab !== 'adv');
            document.getElementById('fin-t-exp').classList.toggle('on', finTab === 'exp'); document.getElementById('fin-t-adv').classList.toggle('on', finTab === 'adv');
            const del = (k, id) => !currentUser?.permissions?.finEdit ? '' : `<button onclick="finDel('${k}','${id}')" class="px-2 py-1 rounded-lg border border-red-800/60 bg-red-950/30 text-red-300 text-xs font-bold">حذف</button>`;
            const ex = appState.finExpenses.filter(e => (e.date || '').startsWith(finMonth)), exT = ex.filter(e => !e.draw).reduce((s, e) => s + e.amount, 0);
            document.getElementById('fin-exp-list').innerHTML = `<div class="flex justify-between mb-2"><b class="text-gold">مصاريف ${finMonth}</b><b class="text-white">${finMoney(exT)}</b></div>` + (ex.map(e => `<div class="flex items-center justify-between gap-2 py-2 border-t border-bordergold/40"><div><b class="text-white">${esc(e.item)}</b> <span class="text-gray-400">${esc(e.date)} • ${e.src === 'drawer' ? 'من الدرج' : 'من الخزنة'}${e.note ? ' • ' + esc(e.note) : ''}</span></div><div class="flex items-center gap-2"><b class="text-white">${finMoney(e.amount)}</b>${e.draw ? '<span class="text-[10px] text-sky-300">سند شريك</span>' : del('exp', e.id)}</div></div>`).join('') || '<p class="text-gray-400">لا توجد مصروفات مسجَّلة لهذا الشهر.</p>');
            const sel = document.getElementById('fa-staff'), cur = sel.value; sel.innerHTML = appState.barbers.map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join(''); if (cur) sel.value = cur;
            const invs = appState.invoices.filter(i => !i.deleted && (i.date || '').startsWith(finMonth));
            document.getElementById('fin-adv-list').innerHTML = appState.barbers.map(b => {
                const c = finPayroll(b, invs, finMonth), earn = Number((c.netBaseSalary + (c.totalComm - c.commWithdrawn) + c.bonusTotal).toFixed(2)), mine = appState.finAdv.concat(appState.advances || [], (appState.payAdj || []).filter(a => a.kind === 'penalty'), appState.advRepay || []).map(a => a.type ? a : Object.assign({}, a, { type: a.reason && a.reason.indexOf('تأخير') >= 0 ? 'خصم تأخير' : 'سلفة', note: a.reason || '', src: 'home', noDel: true })).filter(a => a.staffId === b.id && (a.date || '').startsWith(finMonth)), ded = mine.filter(a => !a.inst).reduce((s, a) => s + a.amount, 0), rem = earn - ded, ib = instBalance(b.id);
                const cw = (appState.commWithdrawals || []).filter(a => a.staffId === b.id && (a.date || '').startsWith(finMonth));
                return `<div class="bg-panelbg border border-bordergold rounded-2xl p-4 text-xs space-y-1.5"><div class="flex justify-between"><b class="text-white text-sm">${esc(b.name)}</b><b class="${rem < 0 ? 'text-red-400' : 'text-emerald-400'}">المتبقي: ${finMoney(rem)}</b></div>
                  <div class="flex justify-between text-gray-300"><span>المستحق (الراتب + العمولة + المكافآت)</span><span>${finMoney(earn)}</span></div><div class="flex justify-between text-gray-300"><span>السلف والخصومات</span><span>${finMoney(ded)}</span></div>
                  <div class="flex justify-between items-center text-sky-300"><span>عمولة متاحة للسحب نقدًا هذا الشهر (منفصلة عن السلف)</span><span class="flex items-center gap-2"><b>${finMoney(c.commRemaining)}</b>${c.commRemaining > 0 ? `<button onclick="withdrawCommission('${b.id}')" class="px-2 py-1 rounded-lg border border-sky-700 text-sky-300 text-xs font-bold">سحب عمولة</button>` : ''}</span></div>` + (ib > 0 ? `<div class="flex justify-between items-center text-amber-300"><span>سلفة بالتقسيط متبقية (تُخصم دفعة دفعة)</span><span class="flex items-center gap-2"><b>${finMoney(ib)}</b><button onclick="instRepayDlg('${b.id}')" class="px-2 py-1 rounded-lg border border-gold text-gold text-xs font-bold">خصم دفعة</button></span></div>` : '') +
                    cw.map(a => `<div class="flex items-center justify-between gap-2 pt-1.5 border-t border-bordergold/40"><span class="text-gray-300"><b class="text-sky-300">عمولة مسحوبة نقدًا</b> ${esc(a.date)} • ${a.src === 'drawer' ? 'من الدرج' : 'من الخزنة'}${a.note ? ' • ' + esc(a.note) : ''}</span><span class="flex items-center gap-2"><b class="text-white">${finMoney(a.amount)}</b>${currentUser?.permissions?.finEdit ? `<button onclick="finDelCommWithdraw('${a.id}')" class="px-2 py-1 rounded-lg border border-red-800/60 bg-red-950/30 text-red-300 text-xs font-bold">حذف</button>` : ''}</span></div>`).join('') +
                    mine.map(a => `<div class="flex items-center justify-between gap-2 pt-1.5 border-t border-bordergold/40"><span class="text-gray-300"><b class="text-white">${esc(a.type)}</b> ${esc(a.date)}${a.src ? (a.src === 'drawer' ? ' • من الدرج' : a.src === 'none' ? '' : ' • من الخزنة') : ''}${a.inst ? ' • بالتقسيط' : ''}${a.note ? ' • ' + esc(a.note) : ''}</span><span class="flex items-center gap-2"><b class="text-white">${finMoney(a.amount)}</b>${del('adv', a.id)}</span></div>`).join('') + '</div>';
            }).join('');
        }
