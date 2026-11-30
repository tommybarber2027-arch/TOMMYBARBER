// ===================== الحسابات: سجل حركات واحد + إضافة حركة من مكان واحد =====================
// بيقرأ من نفس بيانات الخزنة والمصاريف والسلف والسندات (من غير ما يغيّر مكان تخزينها)
let accFilter = 'all', accInit = false;
function accMoves(month) {
    const m = [], inM = x => String(x || '').slice(0, 7) === month;
    const byDay = {}; appState.invoices.filter(i => !i.deleted && inM(i.date)).forEach(i => { const o = byDay[i.date] = byDay[i.date] || { n: 0, t: 0 }; o.n++; o.t += Number(i.total || 0) - Number(i.prepaid || 0); });
    Object.keys(byDay).forEach(d => m.push({ at: d + 'T23:59', date: d, kind: 'مبيعات', label: `مبيعات اليوم (${byDay[d].n} فاتورة)`, amt: byDay[d].t, where: 'الدرج', dir: 'in' }));
    (appState.finExpenses || []).filter(e => inM(e.date)).forEach(e => m.push({ at: e.at || e.date, date: e.date, kind: e.draw ? (/تسليم أرباح/.test(e.item) ? 'توزيع أرباح' : 'سند صرف شريك') : 'مصروف', label: e.item + (e.note && !e.draw ? ' - ' + e.note : ''), amt: -Number(e.amount), where: e.src === 'drawer' ? 'الدرج' : e.src === 'none' ? 'محاسبي فقط' : 'الخزنة', dir: 'out', acc: e.src === 'none' }));
    (appState.finAdv || []).filter(a => inM(a.date)).forEach(a => m.push({ at: a.at || a.date, date: a.date, kind: a.type === 'مرتب' ? 'مرتب' : 'سلفة/خصم', label: `${a.type} - ${a.staffName}${a.note ? ' - ' + a.note : ''}`, amt: -Number(a.amount), where: a.src === 'drawer' ? 'الدرج' : 'الخزنة', dir: 'out' }));
    (appState.vaultAdj || []).filter(a => inM((a.at || '').slice(0, 10))).forEach(a => m.push({ at: a.at, date: (a.at || '').slice(0, 10), kind: a.amount >= 0 ? 'سند قبض' : 'سحب', label: a.note || (a.amount >= 0 ? 'إيداع' : 'سحب يدوي'), amt: Number(a.amount), where: 'الخزنة', dir: a.amount >= 0 ? 'in' : 'out' }));
    (appState.shifts || []).forEach(s => { try { shiftTransfers(s).forEach(t => { if (inM((t.at || '').slice(0, 10))) m.push({ at: t.at, date: (t.at || '').slice(0, 10), kind: 'ترحيل', label: Number(t.amount) >= 0 ? `من الدرج للخزنة (شيفت ${s.no})` : `من الخزنة للدرج (شيفت ${s.no})`, amt: Math.abs(Number(t.amount)), where: 'بين الدرج والخزنة', dir: 'mv' }); }); } catch (e) { } });
    return m.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
function accSetF(f) { accFilter = f; finRefresh(); }
function accRender() {
    const root = document.getElementById('fin-p-log'); if (!root) return;
    const month = finMonth || getTodayISO().slice(0, 7), all = accMoves(month), list = all.filter(x => accFilter === 'all' || (accFilter === 'in' ? x.dir === 'in' : accFilter === 'out' ? x.dir === 'out' : x.dir === 'mv'));
    let vb = 0, dr = 0; try { vb = vaultBalance(); dr = shiftStats(curShift() || ensureShift()).expected; } catch (e) { }
    const inn = all.filter(x => x.dir === 'in').reduce((s, x) => s + x.amt, 0), out = all.filter(x => x.dir === 'out' && !x.acc).reduce((s, x) => s - x.amt, 0);
    const tile = (l, v, c) => `<div class="bg-darkbg rounded-xl p-2.5 text-center"><div class="text-gray-400 text-[11px]">${l}</div><b class="${c || 'text-white'} text-sm">${finMoney(v)}</b></div>`;
    const pill = (k, l) => `<button onclick="accSetF('${k}')" class="set-pill ${accFilter === k ? 'on' : ''}">${l}</button>`;
    const col = { 'مبيعات': 'text-emerald-300', 'سند قبض': 'text-emerald-300', 'مصروف': 'text-red-300', 'مرتب': 'text-amber-300', 'سلفة/خصم': 'text-amber-300', 'سند صرف شريك': 'text-sky-300', 'توزيع أرباح': 'text-sky-300', 'ترحيل': 'text-gray-400', 'سحب': 'text-red-300' };
    root.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs"><div class="grid grid-cols-2 gap-2">${tile('الخزنة دلوقتي', vb, 'text-gold')}${tile('الدرج دلوقتي', dr, 'text-gold')}${tile('داخل الشهر ده', inn, 'text-emerald-300')}${tile('خارج الشهر ده', out, 'text-red-300')}</div>
      <button onclick="accNewDlg()" class="w-full bg-gold text-black font-black py-3 rounded-xl text-sm">+ حركة جديدة (مصروف، سند، مرتب...)</button>
      <div class="flex flex-wrap gap-2">${pill('all', 'الكل')}${pill('in', 'داخل')}${pill('out', 'خارج')}${pill('mv', 'ترحيل')}</div></div>
      <div class="bg-panelbg border border-bordergold rounded-2xl p-3 space-y-1.5 text-xs">${list.map(x => `<div class="flex items-center justify-between gap-2 bg-darkbg rounded-xl px-3 py-2"><div class="min-w-0"><div class="text-white font-bold truncate">${esc(x.label)}</div><div class="text-gray-500 text-[11px]"><span class="${col[x.kind] || 'text-gray-400'} font-bold">${x.kind}</span> • ${esc(x.date)} • ${x.where}</div></div><b class="shrink-0 ${x.dir === 'in' ? 'text-emerald-300' : x.dir === 'out' ? (x.acc ? 'text-gray-400' : 'text-red-300') : 'text-gray-400'}">${x.dir === 'in' ? '+' : x.dir === 'out' ? '−' : ''}${fmt(Math.abs(x.amt))} ج</b></div>`).join('') || '<p class="text-gray-500 text-center py-4">مفيش حركات الشهر ده.</p>'}
      <p class="text-gray-500 text-[11px] leading-relaxed pt-1">المبيعات هنا صافي اللي اتدفع وقت الزيارة (بعد العربون). الحذف من تبويباته الخاصة بصلاحية، والتصحيح الأفضل بقيد عكسي.</p></div>`;
}
const accInp = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white', accLbl = 'block text-gray-400 mb-1 text-xs';
function accNewDlg(type) {
    type = type || byId('an-type')?.value || 'exp'; const keep = { amt: byId('an-amt')?.value || '', note: byId('an-note')?.value || '', date: byId('an-date')?.value || getTodayISO() };
    const T = getTodayISO(), parts = (appState.partners && appState.partners.list) || [], needSrc = ['exp', 'partner', 'staff'].includes(type);
    const who = type === 'partner' ? `<div><label class="${accLbl}">الشريك</label><select id="an-who" class="${accInp}">${parts.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>` : type === 'staff' ? `<div><label class="${accLbl}">الموظف</label><select id="an-who" class="${accInp}">${appState.barbers.filter(b => !b.hidden).map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></div><div><label class="${accLbl}">النوع</label><select id="an-sub" class="${accInp}"><option>سلفة</option><option>خصم</option><option>منتج</option></select></div>` : '';
    askBox('حركة جديدة', `<div class="space-y-2"><div><label class="${accLbl}">إيه اللي حصل؟</label><select id="an-type" class="${accInp}" onchange="accNewDlg(this.value)">
      <option value="exp" ${type === 'exp' ? 'selected' : ''}>مصروف (إيجار، كهرباء، شراء...)</option><option value="partner" ${type === 'partner' ? 'selected' : ''}>سند صرف لشريك (سحب على حسابه)</option><option value="staff" ${type === 'staff' ? 'selected' : ''}>سلفة أو خصم لموظف</option><option value="in" ${type === 'in' ? 'selected' : ''}>سند قبض (فلوس دخلت الخزنة)</option><option value="out" ${type === 'out' ? 'selected' : ''}>سحب من الخزنة</option><option value="mv" ${type === 'mv' ? 'selected' : ''}>ترحيل بين الدرج والخزنة</option></select></div>
      ${type === 'mv' ? '<p class="text-gray-400 text-xs">هتفتحلك شاشة الترحيل.</p>' : `${who}<div class="grid grid-cols-2 gap-2"><div><label class="${accLbl}">المبلغ</label><input id="an-amt" type="number" inputmode="decimal" class="${accInp}" value="${keep.amt}"></div><div><label class="${accLbl}">التاريخ</label><input id="an-date" type="date" max="${T}" class="${accInp}" value="${keep.date}"></div></div>
      <div><label class="${accLbl}">${type === 'exp' ? 'المصروف ده على إيه؟' : type === 'in' ? 'الفلوس دي جاية منين؟' : 'ملاحظة'}</label><input id="an-note" class="${accInp}" value="${esc(keep.note)}"></div>
      ${needSrc ? `<div><label class="${accLbl}">اتدفع من</label><select id="an-src" class="${accInp}"><option value="vault">الخزنة</option><option value="drawer">الدرج</option></select></div>` : ''}`}</div>`, () => {
        if (type === 'mv') { setTimeout(() => drawerToVaultDlg(), 50); return; }
        const amt = Math.round(Number(byId('an-amt').value) * 100) / 100, date = byId('an-date').value || T, note = byId('an-note').value.trim(), src = byId('an-src') ? byId('an-src').value : 'vault', who = byId('an-who') ? byId('an-who').value : '';
        if (!(amt > 0)) { showToast('اكتب المبلغ', 'error'); return false; }
        if (date > T) { showToast('التاريخ لازم يكون النهاردة أو قبله', 'error'); return false; }
        if (type !== 'in' && type !== 'out' && !note && type === 'exp') { showToast('اكتب المصروف ده على إيه', 'error'); return false; }
        const done = msg => { saveState(); try { renderDrawer(); } catch (e) { } finRefresh(); showToast(msg); };
        if (type === 'exp') dwCheckDrawer(src, amt, () => { appState.finExpenses.unshift({ id: finId(), date, item: note, amount: amt, note: '', src, shiftId: src === 'drawer' ? ensureShift().id : '', at: new Date().toISOString() }); logAudit(`مصروف: ${note} ${amt}`); done('تم تسجيل المصروف'); });
        else if (type === 'partner') { if (!ptSuper()) { showToast('سندات الشركاء للمدير الأساسي بس', 'error'); return false; } ptVoucherSave(who, amt, date, src, note); }
        else if (type === 'staff') { const b = appState.barbers.find(x => x.id === who); if (!b) return false; dwCheckDrawer(src, amt, () => { const t = byId('an-sub') ? byId('an-sub').value : 'سلفة'; appState.finAdv.unshift({ id: finId(), date, staffId: b.id, staffName: b.name, type: t, amount: amt, note, src, shiftId: src === 'drawer' ? ensureShift().id : '', at: new Date().toISOString() }); logAudit(`${t} للموظف ${b.name}: ${amt}`); done('تم التسجيل وهيتخصم من مستحقاته'); }); }
        else if (type === 'in' || type === 'out') { if (type === 'out' && amt > vaultBalance()) { askConfirm(`الخزنة فيها ${finMoney(vaultBalance())} بس. تكمل؟`, () => { (appState.vaultAdj = appState.vaultAdj || []).push({ id: 'va' + Date.now(), at: new Date().toISOString(), amount: -amt, note: note || 'سحب' }); logAudit('سحب من الخزنة ' + amt); done('تم'); }, 'كمّل'); } else { (appState.vaultAdj = appState.vaultAdj || []).push({ id: 'va' + Date.now(), at: new Date().toISOString(), amount: type === 'in' ? amt : -amt, note: note || (type === 'in' ? 'سند قبض' : 'سحب') }); logAudit(`${type === 'in' ? 'سند قبض' : 'سحب من الخزنة'} ${amt}`); done('تم'); } }
    }, 'تسجيل');
}
(function () {
    const fr = window.finRefresh; if (typeof fr !== 'function') return;
    window.finRefresh = finRefresh = function () {
        const root = document.getElementById('view-finance'); if (root && !accInit && currentUser?.permissions?.finance) { finTab = 'log'; accInit = true; }
        const r = fr.apply(this, arguments);
        try {
            const bar = document.getElementById('fin-t-exp'), body = document.getElementById('fin-p-exp');
            if (bar && !document.getElementById('fin-t-log')) { const b = document.createElement('button'); b.id = 'fin-t-log'; b.className = 'set-pill'; b.textContent = 'السجل'; b.onclick = () => finShow('log'); bar.parentNode.insertBefore(b, bar); const p = document.createElement('div'); p.id = 'fin-p-log'; p.className = 'space-y-3 hidden'; body.parentNode.insertBefore(p, body); }
            const pf = !!currentUser?.permissions?.finance, t = document.getElementById('fin-t-log'), p = document.getElementById('fin-p-log');
            if (t && p) { t.classList.toggle('hidden', !pf); t.classList.toggle('on', finTab === 'log'); p.classList.toggle('hidden', finTab !== 'log'); if (finTab === 'log') accRender(); }
        } catch (e) { console.error(e); }
        return r;
    };
})();
