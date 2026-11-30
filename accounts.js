// ===================== الحسابات: سجل حركات واحد + إضافة حركة من مكان واحد =====================
// بيقرأ من نفس بيانات الخزنة والمصاريف والسلف والسندات (من غير ما يغيّر مكان تخزينها)
let accFilter = 'all', accInit = false;
function accMoves(month) {
    const m = [], inM = x => String(x || '').slice(0, 7) === month;
    const byDay = {}; appState.invoices.filter(i => !i.deleted && inM(i.date)).forEach(i => { const o = byDay[i.date] = byDay[i.date] || { n: 0, t: 0 }; o.n++; o.t += Number(i.total || 0) - Number(i.prepaid || 0); });
    Object.keys(byDay).forEach(d => m.push({ at: d + 'T23:59', date: d, kind: 'مبيعات', label: `مبيعات اليوم (${byDay[d].n} فاتورة)`, amt: byDay[d].t, where: 'الدرج', dir: 'in' }));
    (appState.finExpenses || []).filter(e => inM(e.date)).forEach(e => m.push({ at: e.at || e.date, date: e.date, kind: e.draw ? (/تسليم أرباح/.test(e.item) ? 'توزيع أرباح' : 'سند صرف شريك') : 'مصروف', label: e.item + (e.note && !e.draw ? ' - ' + e.note : ''), amt: -Number(e.amount), where: e.src === 'drawer' ? 'الدرج' : e.src === 'none' ? 'محاسبي فقط' : 'الخزنة', dir: 'out', acc: e.src === 'none', del: e.draw || e.recur ? null : ['exp', e.id] }));
    (appState.finAdv || []).filter(a => inM(a.date)).forEach(a => m.push({ at: a.at || a.date, date: a.date, kind: a.type === 'مرتب' ? 'مرتب' : 'سلفة/خصم', label: `${a.type} - ${a.staffName}${a.note ? ' - ' + a.note : ''}`, amt: -Number(a.amount), where: a.src === 'drawer' ? 'الدرج' : 'الخزنة', dir: 'out', del: ['adv', a.id] }));
    (appState.vaultAdj || []).filter(a => inM((a.at || '').slice(0, 10))).forEach(a => m.push({ at: a.at, date: (a.at || '').slice(0, 10), kind: a.home ? 'نقل للبيت' : a.amount >= 0 ? 'سند قبض' : 'سحب', label: a.note || (a.amount >= 0 ? 'إيداع' : 'سحب يدوي'), amt: Number(a.amount), where: 'الخزنة', dir: a.home ? 'mv' : a.amount >= 0 ? 'in' : 'out', amt: a.home ? Math.abs(Number(a.amount)) : Number(a.amount) }));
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
    const col = { 'مبيعات': 'text-emerald-300', 'سند قبض': 'text-emerald-300', 'مصروف': 'text-red-300', 'مرتب': 'text-amber-300', 'سلفة/خصم': 'text-amber-300', 'سند صرف شريك': 'text-sky-300', 'توزيع أرباح': 'text-sky-300', 'ترحيل': 'text-gray-400', 'نقل للبيت': 'text-gray-400', 'سحب': 'text-red-300' };
    root.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs"><div class="grid grid-cols-2 gap-2">${tile('الخزنة دلوقتي', vb, 'text-gold')}${tile('الدرج دلوقتي', dr, 'text-gold')}${tile('داخل الشهر ده', inn, 'text-emerald-300')}${tile('خارج الشهر ده', out, 'text-red-300')}</div>
      <div class="grid grid-cols-2 gap-2"><button onclick="accRcptDlg()" class="font-black py-2.5 rounded-xl text-sm" style="background:#064e3b;color:#6ee7b7;border:1px solid #065f46">+ سند قبض</button><button onclick="accPayDlg()" class="font-black py-2.5 rounded-xl text-sm" style="background:#450a0a;color:#fca5a5;border:1px solid #7f1d1d">+ سند صرف</button></div>
      <div class="flex flex-wrap gap-2">${pill('all', 'الكل')}${pill('in', 'داخل')}${pill('out', 'خارج')}${pill('mv', 'ترحيل')}</div></div>
      <div class="bg-panelbg border border-bordergold rounded-2xl p-3 space-y-1.5 text-xs">${list.map(x => `<div class="flex items-center justify-between gap-2 bg-darkbg rounded-xl px-3 py-2"><div class="min-w-0"><div class="text-white font-bold truncate">${esc(x.label)}</div><div class="text-gray-500 text-[11px]"><span class="${col[x.kind] || 'text-gray-400'} font-bold">${x.kind}</span> • ${esc(x.date)} • ${x.where}</div></div>${x.del && currentUser?.permissions?.finEdit ? `<button onclick="finDel('${x.del[0]}','${x.del[1]}');setTimeout(finRefresh,50)" class="text-[10px] text-red-300 border border-red-900/60 rounded-lg px-1.5 py-0.5 shrink-0">حذف</button>` : ''}<b class="shrink-0 ${x.dir === 'in' ? 'text-emerald-300' : x.dir === 'out' ? (x.acc ? 'text-gray-400' : 'text-red-300') : 'text-gray-400'}">${x.dir === 'in' ? '+' : x.dir === 'out' ? '−' : ''}${fmt(Math.abs(x.amt))} ج</b></div>`).join('') || '<p class="text-gray-500 text-center py-4">مفيش حركات الشهر ده.</p>'}
      <p class="text-gray-500 text-[11px] leading-relaxed pt-1">المبيعات هنا صافي اللي اتدفع وقت الزيارة (بعد العربون). الحذف من تبويباته الخاصة بصلاحية، والتصحيح الأفضل بقيد عكسي.</p></div>`;
    try { gwFinCard(); } catch (e) { }
}
const accInp = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white', accLbl = 'block text-gray-400 mb-1 text-xs';
const ACC_CATS = ['إيجار', 'كهرباء ومياه', 'إنترنت وتليفون', 'شراء خامات وأدوات', 'صيانة', 'نظافة', 'دعاية وإعلان', 'مصروف آخر'];
const accCats = () => ACC_CATS.concat(appState.accCats || []);
function accAddCat() { const n = (byId('ap-newcat')?.value || '').trim(); if (!n) { showToast('اكتب اسم البند', 'error'); return; } (appState.accCats = appState.accCats || []); if (!accCats().includes(n)) appState.accCats.push(n); saveState(); const k = byId('ap-cat'); k.innerHTML = accCats().map(c => `<option ${c === n ? 'selected' : ''}>${esc(c)}</option>`).join(''); byId('ap-newcat').value = ''; showToast('اتضاف البند'); }
function accPayDlg(type) {
    type = type || byId('ap-type')?.value || 'exp'; const keep = { amt: byId('ap-amt')?.value || '', note: byId('ap-note')?.value || '', date: byId('ap-date')?.value || getTodayISO() };
    const T = getTodayISO(), parts = (appState.partners && appState.partners.list) || [], emp = ['adv', 'bonus', 'salary'].includes(type);
    const sel = (v, l) => `<option value="${v}" ${type === v ? 'selected' : ''}>${l}</option>`;
    const who = type === 'partner' ? `<div><label class="${accLbl}">الشريك</label><select id="ap-who" class="${accInp}">${parts.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>` : emp ? `<div><label class="${accLbl}">الموظف</label><select id="ap-who" class="${accInp}">${appState.barbers.filter(b => !b.hidden).map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></div>` : '';
    const cat = type === 'exp' ? `<div><label class="${accLbl}">البند</label><select id="ap-cat" class="${accInp}">${accCats().map(c => `<option>${esc(c)}</option>`).join('')}</select><div class="flex gap-2 mt-1.5"><input id="ap-newcat" placeholder="بند جديد" class="${accInp}" style="padding:6px 10px"><button type="button" onclick="accAddCat()" class="px-3 rounded-xl border border-bordergold text-gold font-black shrink-0">+</button></div></div>` : '';
    const hint = { adv: 'السلفة بتتخصم من مستحقات الموظف وبتظهر في كشف راتبه.', bonus: 'المكافأة بتتحسب مصروف على الصالون ومش بتتخصم من الموظف.', salary: 'صرف المرتب بيتخصم من مستحقاته المتبقية.', partner: 'سحب على حساب نصيب الشريك من الأرباح، مش مصروف على الصالون.', exp: '' }[type] || '';
    askBox('سند صرف', `<div class="space-y-2"><div><label class="${accLbl}">نوع السند</label><select id="ap-type" class="${accInp}" onchange="accPayDlg(this.value)">${sel('exp', 'مصروف')}${sel('adv', 'سلفة لموظف')}${sel('salary', 'صرف مرتب لموظف')}${sel('bonus', 'مكافأة / منحة لموظف')}${sel('partner', 'سحب شريك على الحساب')}</select></div>${who}${cat}
      <div class="grid grid-cols-2 gap-2"><div><label class="${accLbl}">المبلغ</label><input id="ap-amt" type="number" inputmode="decimal" class="${accInp}" value="${keep.amt}"></div><div><label class="${accLbl}">التاريخ</label><input id="ap-date" type="date" max="${T}" class="${accInp}" value="${keep.date}"></div></div>
      <div><label class="${accLbl}">ملاحظة</label><input id="ap-note" class="${accInp}" value="${esc(keep.note)}"></div><div><label class="${accLbl}">بيتصرف من</label><select id="ap-src" class="${accInp}"><option value="vault">خزنة الصالون</option><option value="drawer">الدرج</option></select></div>${hint ? `<p class="text-gray-500 text-xs leading-relaxed">${hint}</p>` : ''}</div>`, () => {
        const amt = Math.round(Number(byId('ap-amt').value) * 100) / 100, date = byId('ap-date').value || T, note = byId('ap-note').value.trim(), src = byId('ap-src').value, who = byId('ap-who') ? byId('ap-who').value : '', cat = byId('ap-cat') ? byId('ap-cat').value : '';
        if (!(amt > 0)) { showToast('اكتب المبلغ', 'error'); return false; }
        if (date > T) { showToast('التاريخ لازم يكون النهاردة أو قبله', 'error'); return false; }
        const done = msg => { saveState(); try { renderDrawer(); } catch (e) { } finRefresh(); showToast(msg); }, now = new Date().toISOString(), sid = () => src === 'drawer' ? ensureShift().id : '';
        if (type === 'partner') { if (!ptSuper()) { showToast('سندات الشركاء للمدير الأساسي بس', 'error'); return false; } ptVoucherSave(who, amt, date, src, note); return; }
        if (type === 'exp') { dwCheckDrawer(src, amt, () => { appState.finExpenses.unshift({ id: finId(), date, item: cat + (note ? ' - ' + note : ''), amount: amt, note: '', cat, src, shiftId: sid(), at: now }); logAudit(`مصروف ${cat}: ${amt}`); done('تم تسجيل المصروف'); }); return; }
        const b = appState.barbers.find(x => x.id === who); if (!b) { showToast('اختار الموظف', 'error'); return false; }
        if (type === 'bonus') { dwCheckDrawer(src, amt, () => { appState.finExpenses.unshift({ id: finId(), date, item: `مكافأة - ${b.name}` + (note ? ' - ' + note : ''), amount: amt, note: '', cat: 'مكافآت', src, shiftId: sid(), at: now }); logAudit(`مكافأة ${b.name}: ${amt}`); done('تم تسجيل المكافأة'); }); return; }
        dwCheckDrawer(src, amt, () => { appState.finAdv.unshift({ id: finId(), date, staffId: b.id, staffName: b.name, type: 'سلفة', amount: amt, note: type === 'salary' ? ('صرف مرتب' + (note ? ' - ' + note : '')) : note, src, shiftId: sid(), at: now }); logAudit(`${type === 'salary' ? 'صرف مرتب' : 'سلفة'} ${b.name}: ${amt}`); done('تم. اتخصمت من مستحقاته'); });
    }, 'تسجيل');
}
const ACC_RC = ['إيداع رأس مال من شريك', 'إيراد آخر', 'تحصيل دين', 'تعديل رصيد'];
function accRcptDlg() {
    const T = getTodayISO(), parts = (appState.partners && appState.partners.list) || [];
    askBox('سند قبض', `<div class="space-y-2"><div><label class="${accLbl}">الفلوس دي إيه؟</label><select id="ar-type" class="${accInp}">${ACC_RC.map(c => `<option>${c}</option>`).join('')}</select></div><div><label class="${accLbl}">مين (اختياري)</label><input id="ar-who" class="${accInp}" list="ar-dl" placeholder="اسم الشريك أو الشخص"><datalist id="ar-dl">${parts.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist></div><div class="grid grid-cols-2 gap-2"><div><label class="${accLbl}">المبلغ</label><input id="ar-amt" type="number" inputmode="decimal" class="${accInp}"></div><div><label class="${accLbl}">التاريخ</label><input id="ar-date" type="date" max="${T}" class="${accInp}" value="${T}"></div></div><div><label class="${accLbl}">ملاحظة</label><input id="ar-note" class="${accInp}"></div><p class="text-gray-500 text-xs">الفلوس بتدخل خزنة الصالون.</p></div>`, () => {
        const amt = Math.round(Number(byId('ar-amt').value) * 100) / 100, t = byId('ar-type').value, who = byId('ar-who').value.trim(), note = byId('ar-note').value.trim(), date = byId('ar-date').value || T;
        if (!(amt > 0)) { showToast('اكتب المبلغ', 'error'); return false; } if (date > T) { showToast('التاريخ لازم يكون النهاردة أو قبله', 'error'); return false; }
        (appState.vaultAdj = appState.vaultAdj || []).push({ id: 'va' + Date.now(), at: date === T ? new Date().toISOString() : date + 'T12:00:00.000Z', amount: amt, note: [t, who, note].filter(Boolean).join(' - ') }); logAudit(`سند قبض ${t}: ${amt}`); saveState(); try { renderDrawer(); } catch (e) { } finRefresh(); showToast('تم تسجيل السند');
    }, 'تسجيل');
}
// ---------- الخزنة: الدرج + خزنة الصالون + خزنة البيت (مبسّطة) ----------
const homeBal = () => (appState.homeAdj || []).reduce((s, x) => s + Number(x.amount), 0);
function accHomeDlg() {
    askBox('نقل فلوس لخزنة البيت', `<div class="space-y-2"><p class="text-gray-400 text-xs leading-relaxed">خزنة البيت للفلوس اللي طالعة بره حسابات الصالون (أرباحك الشخصية مثلاً). النقل بينقص خزنة الصالون ويزوّد خزنة البيت.</p><div><label class="${accLbl}">الاتجاه</label><select id="ah-dir" class="${accInp}"><option value="1">من خزنة الصالون ← للبيت</option><option value="-1">من البيت ← لخزنة الصالون</option></select></div><div><label class="${accLbl}">المبلغ</label><input id="ah-amt" type="number" inputmode="decimal" class="${accInp}"></div><div><label class="${accLbl}">ملاحظة</label><input id="ah-note" class="${accInp}"></div></div>`, () => {
        const amt = Number(byId('ah-amt').value), dir = Number(byId('ah-dir').value), note = byId('ah-note').value.trim(); if (!(amt > 0)) { showToast('اكتب المبلغ', 'error'); return false; }
        const have = dir > 0 ? vaultBalance() : homeBal(); const go = () => { const id = 'h' + Date.now().toString(36), at = new Date().toISOString(); (appState.vaultAdj = appState.vaultAdj || []).push({ id: 'va' + id, at, amount: -dir * amt, note: (dir > 0 ? 'نقل لخزنة البيت' : 'من خزنة البيت') + (note ? ' - ' + note : ''), home: true }); (appState.homeAdj = appState.homeAdj || []).push({ id, at, amount: dir * amt, note }); logAudit(`${dir > 0 ? 'نقل لخزنة البيت' : 'نقل من خزنة البيت'} ${amt}`); saveState(); finRefresh(); showToast('تم النقل'); };
        if (amt > have) { askConfirm(`المبلغ أكبر من الرصيد (${finMoney(have)}). تكمل؟`, go, 'كمّل'); return false; } go();
    }, 'نقل');
}
function accVaultHtml() {
    let s, st; try { s = curShift() || ensureShift(); st = shiftStats(s); } catch (e) { return ''; }
    const vb = vaultBalance(), hb = homeBal(), closed = shiftsArr().filter(x => x.status === 'closed').sort((a, b) => b.no - a.no).slice(0, 15), box = (l, v, sub, c) => `<div class="bg-darkbg rounded-xl p-3"><div class="text-gray-400 text-[11px]">${l}</div><b class="${c} text-base">${finMoney(v)}</b><div class="text-gray-500 text-[10px] leading-tight mt-0.5">${sub}</div></div>`;
    const mv = vaultMoves().slice(0, 8);
    return `<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs"><div class="grid grid-cols-3 gap-2">${box('الدرج', st.expected, 'فلوس الكاشير في الشيفت', 'text-gold')}${box('خزنة الصالون', vb, 'فلوس الصالون المحفوظة', vb < 0 ? 'text-red-300' : 'text-gold')}${box('خزنة البيت', hb, 'بره حسابات الصالون', 'text-sky-300')}</div>
      <div class="grid grid-cols-2 gap-2"><button onclick="drawerToVaultDlg()" class="bg-darkbg border border-bordergold text-gray-200 font-bold py-2 rounded-xl">نقل بين الدرج والخزنة</button><button onclick="accHomeDlg()" class="bg-darkbg border border-bordergold text-gray-200 font-bold py-2 rounded-xl">نقل لخزنة البيت</button></div>
      <p class="text-gray-500 leading-relaxed">الدرج بيستقبل مبيعات الكاشير. آخر الشيفت بتنقل منه للخزنة، ولو الدرج محتاج فكة بتنقل من الخزنة له. المصاريف والسندات بتتصرف من أي واحد فيهم.</p></div>
      <div class="bg-panelbg border border-bordergold rounded-2xl p-3 space-y-1 text-xs"><b class="text-white">آخر حركات الخزنة</b>${mv.map(m => `<div class="flex justify-between border-t border-bordergold/30 pt-1"><span class="text-gray-300 truncate">${esc(m.label)}</span><b class="${m.amount >= 0 ? 'text-emerald-300' : 'text-red-300'} shrink-0">${m.amount >= 0 ? '+' : '−'}${fmt(Math.abs(m.amount))}</b></div>`).join('')}</div>
      <details class="bg-panelbg border border-bordergold rounded-2xl p-3 text-xs"><summary class="text-white font-bold cursor-pointer">الشيفتات السابقة (${closed.length})</summary><div class="space-y-1.5 mt-2">${closed.map(x => `<div class="flex items-center justify-between gap-2 border-t border-bordergold/30 pt-1.5"><span class="text-gray-300"><b class="text-white">شيفت ${x.no}</b> ${dwDT(x.closedAt)}<br>مبيعات ${dwMoney(x.total)} • ${x.diff === 0 ? 'مظبوط' : (x.diff > 0 ? 'زيادة ' : 'عجز ') + dwMoney(Math.abs(x.diff))}</span><button onclick="openShiftReport('${x.id}')" class="px-2.5 py-1 rounded-lg border border-bordergold text-gray-200 font-bold shrink-0">طباعة</button></div>`).join('')}</div></details>`;
}
(function () {
    const rd = window.renderDrawer; if (typeof rd === 'function') window.renderDrawer = renderDrawer = function () { const r = rd.apply(this, arguments); try { const v = document.getElementById('fin-p-vault'); if (v) v.innerHTML = accVaultHtml(); } catch (e) { console.error(e); } return r; };
    const fr = window.finRefresh; if (typeof fr !== 'function') return;
    window.finRefresh = finRefresh = function () {
        const pf = !!currentUser?.permissions?.finance, pp = !!(typeof ptSuper === 'function' && (ptSuper() || currentUser?.permissions?.partners));
        if (!accInit && pf) { finTab = 'log'; accInit = true; } if (finTab === 'exp' || finTab === 'adv') finTab = pf ? 'log' : 'vault';
        const r = fr.apply(this, arguments);
        try {
            const bar = document.getElementById('fin-t-exp'), body = document.getElementById('fin-p-exp'); if (!bar) return r;
            ['fin-t-exp', 'fin-t-adv', 'fin-p-exp', 'fin-p-adv'].forEach(i => document.getElementById(i)?.classList.add('hidden'));
            if (!document.getElementById('fin-t-log')) { const mk = (id, txt, k) => { const b = document.createElement('button'); b.id = id; b.className = 'set-pill'; b.textContent = txt; b.onclick = () => finShow(k); return b; }, vt = document.getElementById('fin-t-vault'); bar.parentNode.insertBefore(mk('fin-t-log', 'السجل', 'log'), bar); vt.parentNode.insertBefore(mk('fin-t-partners', 'الشركاء', 'partners'), vt.nextSibling); ['log', 'partners'].forEach(k => { const p = document.createElement('div'); p.id = 'fin-p-' + k; p.className = 'space-y-3 hidden'; body.parentNode.insertBefore(p, body); }); const vp = document.getElementById('fin-p-vault'); vp.innerHTML = accVaultHtml(); }
            document.getElementById('fin-t-log').classList.toggle('hidden', !pf); document.getElementById('fin-t-partners').classList.toggle('hidden', !pp);
            ['log', 'partners'].forEach(k => { document.getElementById('fin-t-' + k).classList.toggle('on', finTab === k); document.getElementById('fin-p-' + k).classList.toggle('hidden', finTab !== k); });
            document.getElementById('fin-month').classList.toggle('hidden', finTab === 'vault' || finTab === 'partners');
            if (finTab === 'log') accRender(); if (finTab === 'partners') { try { renderPartners(); } catch (e) { } }
            if (finTab === 'vault') document.getElementById('fin-p-vault').innerHTML = accVaultHtml();
        } catch (e) { console.error(e); }
        return r;
    };
    const ra = window.renderAll; if (typeof ra === 'function') window.renderAll = renderAll = function () { const r = ra.apply(this, arguments); try { const pf = !!currentUser?.permissions?.finance; document.querySelectorAll('[data-perm="partners"]').forEach(b => { if (b.classList.contains('nav-btn') && pf) b.classList.add('hidden'); }); } catch (e) { } return r; };
})();
