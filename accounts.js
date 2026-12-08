// ===================== الحسابات: كل الفلوس في 3 خزائن (الدرج، خزنة الصالون، خزنة البيت) + سند قبض + سند صرف + تحويل =====================
// كل حركة بتتسجل مرة واحدة في السجل، وليها حساب واضح. بتتخزن في نفس بيانات الخزنة والمصاريف والسلف القديمة.
let accFilter = 'all', accAcct = 'all', accInit = false;
const ACC_N = { drawer: 'الدرج', vault: 'خزنة الصالون', home: 'خزنة البيت' };
const homeBal = () => (appState.homeAdj || []).reduce((s, x) => s + Number(x.amount), 0);
function accBal(k) { try { return k === 'drawer' ? shiftStats(curShift() || ensureShift()).expected : k === 'vault' ? vaultBalance() : homeBal(); } catch (e) { return 0; } }
// إيرادات تانية غير المبيعات (اشتراكات شركات، إيراد آخر) بتدخل في الأرباح
function accRevIn(inR) { return (appState.vaultAdj || []).concat(appState.homeAdj || []).filter(x => x.rev && x.amount > 0 && inR(x.date || (x.at || '').slice(0, 10))).reduce((s, x) => s + Number(x.amount), 0); }
function accMoves(month) {
    const m = [], inM = x => String(x || '').slice(0, 7) === month;
    const byDay = {}; appState.invoices.filter(i => !i.deleted && inM(i.date)).forEach(i => { const o = byDay[i.date] = byDay[i.date] || { n: 0, t: 0 }; o.n++; o.t += Number(i.total || 0) - Number(i.prepaid || 0); });
    Object.keys(byDay).forEach(d => m.push({ at: d + 'T23:59', date: d, kind: 'مبيعات', label: `مبيعات اليوم (${byDay[d].n} فاتورة)`, amt: byDay[d].t, acct: 'drawer', dir: 'in' }));
    (appState.finExpenses || []).filter(e => inM(e.date)).forEach(e => m.push({ at: e.at || e.date, date: e.date, kind: e.draw ? (/تسليم أرباح/.test(e.item) ? 'توزيع أرباح' : 'سند صرف شريك') : 'سند صرف', label: e.item + (e.note && !e.draw ? ' - ' + e.note : ''), amt: -Number(e.amount), acct: e.src === 'none' ? '' : (e.src === 'drawer' ? 'drawer' : e.src === 'home' ? 'home' : 'vault'), dir: 'out', acc: e.src === 'none', del: e.draw || e.recur ? null : ['exp', e.id] }));
    (appState.finAdv || []).filter(a => inM(a.date)).forEach(a => m.push({ at: a.at || a.date, date: a.date, kind: 'سلفة موظف', label: `${a.type} - ${a.staffName}${a.note ? ' - ' + a.note : ''}`, amt: -Number(a.amount), acct: a.src === 'drawer' ? 'drawer' : a.src === 'home' ? 'home' : 'vault', dir: 'out', del: ['adv', a.id] }));
    // سحب عمولة نقدًا (منفصل عن السلف في المرتب، لكنه خروج نقدي فعلي لا بد أن يظهر هنا زي أي حركة تانية)
    (appState.commWithdrawals || []).filter(a => inM(a.date)).forEach(a => m.push({ at: a.at || a.date, date: a.date, kind: 'سحب عمولة', label: `سحب عمولة - ${a.staffName}${a.note ? ' - ' + a.note : ''}`, amt: -Number(a.amount), acct: a.src === 'drawer' ? 'drawer' : 'vault', dir: 'out', del: ['cw', a.id] }));
    (appState.vaultAdj || []).filter(a => !a.home && !a.xfer && inM((a.date || a.at || '').slice(0, 10))).forEach(a => m.push({ at: a.at, date: (a.date || a.at || '').slice(0, 10), kind: a.amount >= 0 ? 'سند قبض' : 'سحب', label: a.note || (a.amount >= 0 ? 'إيداع' : 'سحب يدوي'), amt: Number(a.amount), acct: a.dst || 'vault', dir: a.amount >= 0 ? 'in' : 'out', rev: a.rev }));
    (appState.homeAdj || []).filter(a => a.kind === 'rcpt' && inM((a.date || a.at || '').slice(0, 10))).forEach(a => m.push({ at: a.at, date: (a.date || a.at || '').slice(0, 10), kind: 'سند قبض', label: a.note || 'قبض', amt: Number(a.amount), acct: 'home', dir: 'in', rev: a.rev }));
    (appState.homeAdj || []).filter(a => a.kind === 'xfer' && inM((a.at || '').slice(0, 10))).forEach(a => m.push({ at: a.at, date: (a.at || '').slice(0, 10), kind: 'تحويل', label: a.amount > 0 ? 'من خزنة الصالون ← خزنة البيت' : 'من خزنة البيت ← خزنة الصالون', amt: Math.abs(a.amount), acct: 'home', acct2: 'vault', dir: 'mv' }));
    (appState.shifts || []).forEach(s => { try { shiftTransfers(s).forEach(t => { if (t.note !== 'سند قبض' && inM((t.at || '').slice(0, 10))) m.push({ at: t.at, date: (t.at || '').slice(0, 10), kind: 'تحويل', label: Number(t.amount) >= 0 ? `من الدرج ← خزنة الصالون (شيفت ${s.no})` : `من خزنة الصالون ← الدرج (شيفت ${s.no})`, amt: Math.abs(Number(t.amount)), acct: 'drawer', acct2: 'vault', dir: 'mv' }); }); } catch (e) { } });
    return m.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
function accSetF(f) { accFilter = f; finRefresh(); }
function accSetA(a) { accAcct = a; finRefresh(); }
function accRender() {
    const root = document.getElementById('fin-p-log'); if (!root) return;
    const month = finMonth || getTodayISO().slice(0, 7), all = accMoves(month);
    const list = all.filter(x => (accAcct === 'all' || x.acct === accAcct || x.acct2 === accAcct) && (accFilter === 'all' || (accFilter === 'in' ? x.dir === 'in' : accFilter === 'out' ? x.dir === 'out' : x.dir === 'mv')));
    const inn = all.filter(x => x.dir === 'in').reduce((s, x) => s + x.amt, 0), out = all.filter(x => x.dir === 'out' && !x.acc).reduce((s, x) => s - x.amt, 0);
    const tile = (k, c) => `<button onclick="accSetA('${accAcct === k ? 'all' : k}')" class="rounded-xl p-2.5 text-center ${accAcct === k ? 'border border-gold' : ''}" style="background:#0d0b07"><div class="text-gray-400 text-[11px]">${ACC_N[k]}</div><b class="${c} text-sm">${fmt(accBal(k))}</b></button>`;
    const pill = (k, l) => `<button onclick="accSetF('${k}')" class="set-pill ${accFilter === k ? 'on' : ''}">${l}</button>`;
    const col = { 'مبيعات': 'text-emerald-300', 'سند قبض': 'text-emerald-300', 'سند صرف': 'text-red-300', 'سلفة موظف': 'text-amber-300', 'سند صرف شريك': 'text-sky-300', 'توزيع أرباح': 'text-sky-300', 'تحويل': 'text-gray-400', 'سحب': 'text-red-300', 'سحب عمولة': 'text-sky-300' };
    root.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl p-3 space-y-3 text-xs"><div class="grid grid-cols-3 gap-2">${tile('drawer', 'text-gold')}${tile('vault', 'text-gold')}${tile('home', 'text-sky-300')}</div>
      <div class="grid grid-cols-3 gap-2"><button onclick="accRcptDlg()" class="font-black py-2.5 rounded-xl" style="background:#064e3b;color:#6ee7b7;border:1px solid #065f46">+ سند قبض</button><button onclick="accPayDlg()" class="font-black py-2.5 rounded-xl" style="background:#450a0a;color:#fca5a5;border:1px solid #7f1d1d">+ سند صرف</button><button onclick="accXferDlg()" class="font-black py-2.5 rounded-xl" style="background:#1c1917;color:#e7e5e4;border:1px solid #57534e">⇄ تحويل</button></div>
      <div class="flex flex-wrap items-center gap-2 text-gray-400"><span>${accAcct === 'all' ? 'كل الخزائن' : ACC_N[accAcct]}</span><span class="mr-auto">داخل <b class="text-emerald-300">${fmt(inn)}</b> • خارج <b class="text-red-300">${fmt(out)}</b></span></div>
      <div class="flex flex-wrap gap-2">${pill('all', 'الكل')}${pill('in', 'داخل')}${pill('out', 'خارج')}${pill('mv', 'تحويلات')}</div></div>
      <div class="bg-panelbg border border-bordergold rounded-2xl p-3 space-y-1.5 text-xs">${list.map(x => `<div class="flex items-center justify-between gap-2 bg-darkbg rounded-xl px-3 py-2"><div class="min-w-0"><div class="text-white font-bold truncate">${esc(x.label)}</div><div class="text-gray-500 text-[11px]"><span class="${col[x.kind] || 'text-gray-400'} font-bold">${x.kind}</span> • ${esc(x.date)}${x.acct ? ' • ' + ACC_N[x.acct] : ' • محاسبي فقط'}</div></div>${x.del && currentUser?.permissions?.finEdit ? `<button onclick="${x.del[0] === 'cw' ? `finDelCommWithdraw('${x.del[1]}')` : `finDel('${x.del[0]}','${x.del[1]}')`};setTimeout(finRefresh,50)" class="text-[10px] text-red-300 border border-red-900/60 rounded-lg px-1.5 py-0.5 shrink-0">حذف</button>` : ''}<b class="shrink-0 ${x.dir === 'in' ? 'text-emerald-300' : x.dir === 'out' ? (x.acc ? 'text-gray-400' : 'text-red-300') : 'text-gray-400'}">${x.dir === 'in' ? '+' : x.dir === 'out' ? '−' : ''}${fmt(Math.abs(x.amt))}</b></div>`).join('') || '<p class="text-gray-500 text-center py-4">لا توجد حركات مسجَّلة.</p>'}
      <p class="text-gray-500 text-[11px] leading-relaxed pt-1">المبيعات هنا صافي اللي اتدفع وقت الزيارة (بعد العربون). التصحيح الأفضل بقيد عكسي، والحذف بصلاحية خاصة.</p></div>`;
    try { gwFinCard(); } catch (e) { }
}
const accInp = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white', accLbl = 'block text-gray-400 mb-1 text-xs';
const accSel = (id, cur, only) => `<select id="${id}" class="${accInp}">${Object.keys(ACC_N).filter(k => !only || only.includes(k)).map(k => `<option value="${k}" ${k === cur ? 'selected' : ''}>${ACC_N[k]} (${fmt(accBal(k))})</option>`).join('')}</select>`;
// تحرك فلوس من/إلى حساب (بدون ما يتأثر الربح): الدرج<->الخزنة بترحيل الشيفت، الخزنة<->البيت بقيدين متقابلين
function accMove(from, to, amt, note) {
    const at = new Date().toISOString(), tag = 'x' + Date.now().toString(36), who = currentUser ? currentUser.displayName : '', hop = (f, t) => {
        if ((f === 'drawer' && t === 'vault') || (f === 'vault' && t === 'drawer')) { const s = ensureShift(); (s.transfers = s.transfers || []).push({ id: 'tr' + tag + f[0], at, amount: f === 'drawer' ? amt : -amt, by: who, note: note || 'تحويل' }); }
        else { const d = f === 'vault' ? 1 : -1; (appState.vaultAdj = appState.vaultAdj || []).push({ id: 'va' + tag + f[0], at, amount: -d * amt, note: (d > 0 ? 'تحويل لخزنة البيت' : 'تحويل من خزنة البيت') + (note ? ' - ' + note : ''), home: true, xfer: true }); (appState.homeAdj = appState.homeAdj || []).push({ id: 'h' + tag + f[0], at, amount: d * amt, note, kind: 'xfer' }); }
    };
    if (from === 'drawer' && to === 'home') { hop('drawer', 'vault'); hop('vault', 'home'); } else if (from === 'home' && to === 'drawer') { hop('home', 'vault'); hop('vault', 'drawer'); } else hop(from, to);
    logAudit(`تحويل ${amt} من ${ACC_N[from]} إلى ${ACC_N[to]}`);
}
function accXferDlg() {
    askBox('تحويل بين الخزائن', `<div class="space-y-2"><p class="text-gray-400 text-xs leading-relaxed">ينقل المبلغ من خزنة إلى أخرى. لا يُحتسب كمصروف ولا كربح، ويبقى إجمالي أموالك كما هو.</p><div class="grid grid-cols-2 gap-2"><div><label class="${accLbl}">من</label>${accSel('ax-f', 'drawer')}</div><div><label class="${accLbl}">إلى</label>${accSel('ax-t', 'vault')}</div></div><div><label class="${accLbl}">المبلغ</label><input id="ax-amt" type="number" inputmode="decimal" class="${accInp}"></div><div><label class="${accLbl}">ملاحظة</label><input id="ax-note" class="${accInp}"></div></div>`, () => {
        const f = byId('ax-f').value, t = byId('ax-t').value, amt = Math.round(Number(byId('ax-amt').value) * 100) / 100, note = byId('ax-note').value.trim();
        if (f === t) { showToast('اختار خزنتين مختلفين', 'error'); return false; } if (!(amt > 0)) { showToast('اكتب المبلغ', 'error'); return false; }
        const go = () => { accMove(f, t, amt, note); saveState(); try { renderAll(); } catch (e) { } finRefresh(); showToast('تم التحويل'); };
        if (amt > accBal(f)) { askConfirm(`الرصيد في ${ACC_N[f]} ${fmt(accBal(f))} بس. تكمل؟`, go, 'كمّل'); return false; } go();
    }, 'تحويل');
}
const ACC_SPEC = { 'سلفة لموظف': 'adv', 'مرتب موظف': 'salary', 'مكافأة / منحة': 'bonus', 'سحب شريك على الحساب': 'partner' };
const ACC_CATS = ['سلفة لموظف', 'مرتب موظف', 'مكافأة / منحة', 'إيجار المكان', 'كهرباء', 'مياه', 'إنترنت وتليفون', 'أدوات وخامات حلاقة', 'نظافة', 'صيانة وتشطيب', 'دعاية وإعلان', 'زكاة وصدقات', 'سحب شريك على الحساب', 'مصروف آخر'];
const accCats = () => ACC_CATS.concat(appState.accCats || []).filter(c => !(typeof featOff === 'function' && featOff('partners') && /شريك/.test(c)));
function accAddCat() { const n = (byId('ap-newcat')?.value || '').trim(); if (!n) { showToast('اكتب اسم البند', 'error'); return; } (appState.accCats = appState.accCats || []); if (!accCats().includes(n)) appState.accCats.push(n); saveState(); accPayDlg(n); }
function accPayDlg(cat) {
    cat = cat || byId('ap-cat')?.value || ACC_CATS[3]; const type = ACC_SPEC[cat] || 'exp'; const keep = { amt: byId('ap-amt')?.value || '', note: byId('ap-note')?.value || '', date: byId('ap-date')?.value || getTodayISO(), src: byId('ap-src')?.value || 'vault' };
    const T = getTodayISO(), parts = (appState.partners && appState.partners.list) || [], emp = ['adv', 'bonus', 'salary'].includes(type);
    const who = type === 'partner' ? `<div><label class="${accLbl}">الشريك</label><select id="ap-who" class="${accInp}">${parts.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></div>` : emp ? `<div><label class="${accLbl}">الموظف</label><select id="ap-who" class="${accInp}">${appState.barbers.filter(b => !b.hidden).map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select></div>` : '';
    const hint = { adv: 'السلفة بتتخصم من مستحقات الموظف وبتظهر في كشف راتبه.', bonus: 'المكافأة مصروف على الصالون ومش بتتخصم من الموظف.', salary: 'صرف المرتب بيتخصم من مستحقاته المتبقية.', partner: 'سحب على حساب نصيب الشريك من الأرباح، مش مصروف على الصالون.', exp: 'المصروف بيقلل الربح.' }[type] || '';
    askBox('سند صرف', `<div class="space-y-2"><div><label class="${accLbl}">البند (صرفت على إيه؟)</label><select id="ap-cat" class="${accInp}" onchange="accPayDlg(this.value)">${accCats().map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select><div class="flex gap-2 mt-1.5"><input id="ap-newcat" placeholder="بند جديد" class="${accInp}" style="padding:6px 10px"><button type="button" onclick="accAddCat()" class="px-3 rounded-xl border border-bordergold text-gold font-black shrink-0">+</button></div></div>${who}
      <div class="grid grid-cols-2 gap-2"><div><label class="${accLbl}">المبلغ</label><input id="ap-amt" type="number" inputmode="decimal" class="${accInp}" value="${keep.amt}"></div><div><label class="${accLbl}">التاريخ</label><input id="ap-date" type="date" max="${T}" class="${accInp}" value="${keep.date}"></div></div>
      <div><label class="${accLbl}">ملاحظة</label><input id="ap-note" class="${accInp}" value="${esc(keep.note)}"></div><div><label class="${accLbl}">اتدفع من</label>${accSel('ap-src', keep.src, type === 'partner' ? ['vault', 'drawer'] : null)}</div><p class="text-gray-500 text-xs leading-relaxed">${hint}</p></div>`, () => {
        const amt = Math.round(Number(byId('ap-amt').value) * 100) / 100, date = byId('ap-date').value || T, note = byId('ap-note').value.trim(), src = byId('ap-src').value, who = byId('ap-who') ? byId('ap-who').value : '', cat = byId('ap-cat').value, type = ACC_SPEC[cat] || 'exp';
        if (!(amt > 0)) { showToast('اكتب المبلغ', 'error'); return false; } if (date > T) { showToast('التاريخ لازم يكون النهاردة أو قبله', 'error'); return false; }
        const now = new Date().toISOString(), sid = () => src === 'drawer' ? ensureShift().id : '', homeOut = (label) => { if (src === 'home') (appState.homeAdj = appState.homeAdj || []).push({ id: 'h' + Date.now().toString(36), at: now, amount: -amt, note: label, kind: 'pay' }); };
        const check = go => { if (src === 'home') { if (amt > homeBal()) askConfirm(`خزنة البيت فيها ${fmt(homeBal())} بس. تكمل؟`, go, 'كمّل'); else go(); } else dwCheckDrawer(src, amt, go); };
        const done = msg => { saveState(); try { renderDrawer(); } catch (e) { } finRefresh(); showToast(msg); };
        if (type === 'partner') { if (!ptSuper()) { showToast('سندات الشركاء للمدير الأساسي بس', 'error'); return false; } ptVoucherSave(who, amt, date, src, note); return; }
        if (type === 'exp') { check(() => { appState.finExpenses.unshift({ id: finId(), date, item: cat + (note ? ' - ' + note : ''), amount: amt, note: '', cat, src, shiftId: sid(), at: now }); homeOut(cat); logAudit(`مصروف ${cat}: ${amt}`); done('تم تسجيل المصروف'); }); return; }
        const b = appState.barbers.find(x => x.id === who); if (!b) { showToast('اختار الموظف', 'error'); return false; }
        if (type === 'bonus') { check(() => { appState.finExpenses.unshift({ id: finId(), date, item: `مكافأة - ${b.name}` + (note ? ' - ' + note : ''), amount: amt, note: '', cat: 'مكافآت', src, shiftId: sid(), at: now }); homeOut('مكافأة ' + b.name); logAudit(`مكافأة ${b.name}: ${amt}`); done('تم تسجيل المكافأة'); }); return; }
        check(() => { appState.finAdv.unshift({ id: finId(), date, staffId: b.id, staffName: b.name, type: 'سلفة', amount: amt, note: type === 'salary' ? ('صرف مرتب' + (note ? ' - ' + note : '')) : note, src, shiftId: sid(), at: now }); homeOut((type === 'salary' ? 'مرتب ' : 'سلفة ') + b.name); logAudit(`${type === 'salary' ? 'صرف مرتب' : 'سلفة'} ${b.name}: ${amt}`); done('تم. اتخصمت من مستحقاته'); });
    }, 'تسجيل');
}
const noPartners = () => typeof featOff === 'function' && featOff('partners');
const accRc = () => ACC_RC.filter(c => !(noPartners() && /شريك/.test(c[0])));
const ACC_RC = [['إيراد اشتراك / تعاقد (شركة أو جهة)', 1], ['إيراد آخر', 1], ['تحصيل دين من حد', 0], ['إيداع رأس مال من شريك', 0], ['تعديل رصيد', 0]];
function accRcptDlg() {
    const T = getTodayISO(), parts = (appState.partners && appState.partners.list) || [];
    askBox('سند قبض', `<div class="space-y-2"><div><label class="${accLbl}">قبضت فلوس عن إيه؟</label><select id="ar-type" class="${accInp}">${accRc().map(c => `<option>${c[0]}</option>`).join('')}</select></div><div><label class="${accLbl}">من مين</label><input id="ar-who" class="${accInp}" list="ar-dl" placeholder="اسم الشركة أو الشخص"><datalist id="ar-dl">${parts.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist></div><div class="grid grid-cols-2 gap-2"><div><label class="${accLbl}">المبلغ</label><input id="ar-amt" type="number" inputmode="decimal" class="${accInp}"></div><div><label class="${accLbl}">التاريخ</label><input id="ar-date" type="date" max="${T}" class="${accInp}" value="${T}"></div></div><div><label class="${accLbl}">دخلت فين</label>${accSel('ar-dst', 'vault')}</div><div><label class="${accLbl}">ملاحظة</label><input id="ar-note" class="${accInp}"></div><p class="text-gray-500 text-xs leading-relaxed">الإيراد (اشتراك أو إيراد آخر) بيدخل في أرباح الصالون. رأس المال والديون والتعديل بيزوّدوا الفلوس بس من غير ما يتحسبوا ربح.</p></div>`, () => {
        const amt = Math.round(Number(byId('ar-amt').value) * 100) / 100, ti = byId('ar-type').selectedIndex, t = accRc()[ti][0], rev = !!accRc()[ti][1], who = byId('ar-who').value.trim(), note = byId('ar-note').value.trim(), date = byId('ar-date').value || T, dst = byId('ar-dst').value;
        if (!(amt > 0)) { showToast('اكتب المبلغ', 'error'); return false; } if (date > T) { showToast('التاريخ لازم يكون النهاردة أو قبله', 'error'); return false; }
        const at = date === T ? new Date().toISOString() : date + 'T12:00:00.000Z', label = [t, who, note].filter(Boolean).join(' - '), id = Date.now().toString(36);
        if (dst === 'home') (appState.homeAdj = appState.homeAdj || []).push({ id: 'h' + id, at, date, amount: amt, note: label, kind: 'rcpt', rev });
        else { (appState.vaultAdj = appState.vaultAdj || []).push({ id: 'va' + id, at, date, amount: amt, note: label, rev }); if (dst === 'drawer') { const s = ensureShift(); (s.transfers = s.transfers || []).push({ id: 'tr' + id, at, amount: -amt, by: currentUser ? currentUser.displayName : '', note: 'سند قبض' }); (appState.vaultAdj.find(z => z.id === 'va' + id)).dst = 'drawer'; } }
        logAudit(`سند قبض ${t}: ${amt} في ${ACC_N[dst]}`); saveState(); try { renderAll(); } catch (e) { } finRefresh(); showToast('تم تسجيل السند');
    }, 'تسجيل');
}
// ---------- تبويب الخزائن: تفصيل كل خزنة + الشيفتات ----------
function accVaultHtml() {
    let s, st; try { s = curShift() || ensureShift(); st = shiftStats(s); } catch (e) { return ''; }
    const closed = shiftsArr().filter(x => x.status === 'closed').sort((a, b) => b.no - a.no).slice(0, 15), card = (k, sub, c, rows) => `<div class="bg-panelbg border border-bordergold rounded-2xl p-3 space-y-1.5 text-xs"><div class="flex items-center justify-between"><div><b class="text-white text-sm">${ACC_N[k]}</b><div class="text-gray-500 text-[11px]">${sub}</div></div><b class="${c} text-lg">${fmt(accBal(k))} ج</b></div>${rows}</div>`;
    const mv = vaultMoves().slice(0, 6), hm = (appState.homeAdj || []).slice(-6).reverse();
    const rw = (l, v) => `<div class="flex justify-between border-t border-bordergold/30 pt-1"><span class="text-gray-300 truncate">${esc(l)}</span><b class="${v >= 0 ? 'text-emerald-300' : 'text-red-300'} shrink-0">${v >= 0 ? '+' : '−'}${fmt(Math.abs(v))}</b></div>`;
    return `<div class="space-y-3">${card('drawer', `فلوس الكاشير • شيفت ${s.no}`, 'text-gold', '')}${card('vault', 'فلوس الصالون المحفوظة', accBal('vault') < 0 ? 'text-red-300' : 'text-gold', mv.map(m => rw(m.label, m.amount)).join(''))}${card('home', 'بره حسابات الصالون (البيت)', 'text-sky-300', hm.map(h => rw(h.note || (h.kind === 'xfer' ? 'تحويل' : 'حركة'), h.amount)).join(''))}
      <button onclick="accXferDlg()" class="w-full font-black py-2.5 rounded-xl text-sm" style="background:#1c1917;color:#e7e5e4;border:1px solid #57534e">⇄ تحويل بين الخزائن</button>
      <p class="text-gray-500 text-xs leading-relaxed px-1">الدرج بيستقبل مبيعات الكاشير. آخر الشيفت بتحوّل منه للخزنة. خزنة البيت للفلوس اللي بره حسابات الصالون.</p>
      <details class="bg-panelbg border border-bordergold rounded-2xl p-3 text-xs"><summary class="text-white font-bold cursor-pointer">الشيفتات السابقة (${closed.length})</summary><div class="space-y-1.5 mt-2">${closed.map(x => `<div class="flex items-center justify-between gap-2 border-t border-bordergold/30 pt-1.5"><span class="text-gray-300"><b class="text-white">شيفت ${x.no}</b> ${dwDT(x.closedAt)}<br>مبيعات ${dwMoney(x.total)} • ${x.diff === 0 ? 'مظبوط' : (x.diff > 0 ? 'زيادة ' : 'عجز ') + dwMoney(Math.abs(x.diff))}</span><button onclick="openShiftReport('${x.id}')" class="px-2.5 py-1 rounded-lg border border-bordergold text-gray-200 font-bold shrink-0">طباعة</button></div>`).join('')}</div></details></div>`;
}
(function () {
    const rd = window.renderDrawer; if (typeof rd === 'function') window.renderDrawer = renderDrawer = function () { const r = rd.apply(this, arguments); try { const v = document.getElementById('fin-p-vault'); if (v) v.innerHTML = accVaultHtml(); } catch (e) { console.error(e); } return r; };
    const fr = window.finRefresh; if (typeof fr !== 'function') return;
    window.finRefresh = finRefresh = function () {
        const pf = !!currentUser?.permissions?.finance, pp = !noPartners() && !!(typeof ptSuper === 'function' && (ptSuper() || currentUser?.permissions?.partners));
        if (noPartners() && finTab === 'partners') finTab = pf ? 'log' : 'vault';
        if (!accInit && pf) { finTab = 'log'; accInit = true; } if (finTab === 'exp' || finTab === 'adv') finTab = pf ? 'log' : 'vault';
        const r = fr.apply(this, arguments);
        try {
            const bar = document.getElementById('fin-t-exp'), body = document.getElementById('fin-p-exp'); if (!bar) return r;
            ['fin-t-exp', 'fin-t-adv', 'fin-p-exp', 'fin-p-adv'].forEach(i => { const x = document.getElementById(i); if (x) x.style.setProperty('display', 'none', 'important'); });
            const vt = document.getElementById('fin-t-vault'); vt.textContent = 'الخزائن';
            if (!document.getElementById('fin-t-log')) { const mk = (id, txt, k) => { const b = document.createElement('button'); b.id = id; b.className = 'set-pill'; b.textContent = txt; b.onclick = () => finShow(k); return b; }; bar.parentNode.insertBefore(mk('fin-t-log', 'الحركات', 'log'), bar); vt.parentNode.insertBefore(mk('fin-t-partners', 'الشركاء', 'partners'), vt.nextSibling); ['log', 'partners'].forEach(k => { const p = document.createElement('div'); p.id = 'fin-p-' + k; p.className = 'space-y-3 hidden'; body.parentNode.insertBefore(p, body); }); }
            document.getElementById('fin-t-log').classList.toggle('hidden', !pf); document.getElementById('fin-t-partners').classList.toggle('hidden', !pp);
            ['log', 'partners'].forEach(k => { document.getElementById('fin-t-' + k).classList.toggle('on', finTab === k); document.getElementById('fin-p-' + k).classList.toggle('hidden', finTab !== k); });
            document.getElementById('fin-month').classList.toggle('hidden', finTab !== 'log');
            if (finTab === 'log') accRender(); if (finTab === 'partners') { try { renderPartners(); } catch (e) { } }
            if (finTab === 'vault') document.getElementById('fin-p-vault').innerHTML = accVaultHtml();
        } catch (e) { console.error(e); }
        return r;
    };
    setInterval(() => { try { document.body.classList.toggle('acc-in', !!currentUser?.permissions?.finance); } catch (e) { } }, 1000);
})();
