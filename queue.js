// ===================== الانتظار (طابور الزباين اللي من غير حجز) =====================
// appState.queue = { day, seq, list:[{id,no,name,phone,svc,at,status:'wait'|'called'|'serving'|'done'|'gone',chair,barberId,calledAt}] }  | الترقيم بيبدأ من 1 كل يوم
const QS = { wait: ['منتظر', 'text-amber-300'], called: ['اتنادى عليه', 'text-sky-300'], serving: ['على الكرسي', 'text-emerald-300'], done: ['خلّص', 'text-gray-400'], gone: ['مجاش', 'text-red-300'] };
const qDay = () => localISO(new Date(Date.now() - BIZ_SHIFT));
function qData() {
    const q = appState.queue = appState.queue || { day: '', seq: 0, list: [] };
    if (q.day !== qDay()) { q.day = qDay(); q.seq = 0; q.list = []; }   // يوم جديد = ترقيم جديد
    if (!Array.isArray(q.list)) q.list = [];   // فايربيز بيمسح المصفوفة الفاضية، فالجهاز اللي بيجيب البيانات من السحابة كان بيلاقي list ناقصة وشاشة الانتظار تفضل فاضية
    if (!Number.isFinite(Number(q.seq))) q.seq = 0;
    return q;
}
const qDig = p => String(p || '').replace(/\D/g, '').slice(-10);
function qFindClient(phone) {   // عميل قديم بالرقم (من العملاء أو من الفواتير)
    const d = qDig(phone); if (d.length < 8) return null;
    const c = (appState.clients || []).find(x => qDig(x.phone) === d), inv = (appState.invoices || []).filter(i => !i.deleted && qDig(i.clientPhone) === d);
    if (!c && !inv.length) return null; return { name: (c && c.name) || (inv[0] && inv[0].clientName) || '', visits: inv.length, isClient: !!c };
}
function qCatsByWork() {   // الأقسام الأكتر شغلاً الأول
    const n = {}; (appState.invoices || []).forEach(i => { if (!i.deleted) (i.items || []).forEach(it => { if (it.kind !== 'product' && it.category) n[it.category] = (n[it.category] || 0) + Number(it.qty || 1); }); });
    return (appState.categories || []).filter(c => c.id !== (typeof PROD_CAT !== 'undefined' ? PROD_CAT : '') && (appState.catalog || []).some(i => i.category === c.id && !i.hidden)).sort((a, b) => (n[b.id] || 0) - (n[a.id] || 0));
}
const qAvg = () => Number(appState.queueAvg) > 0 ? Number(appState.queueAvg) : 25;
function qWorkers() {   // عدد العاملين اليوم (الحاضرون، وإذا لم يوجد تسجيل حضور: كل المصففين)
    const all = (appState.barbers || []).filter(b => !b.hidden && (typeof isPerf !== 'function' || isPerf(b))), log = (appState.attendanceLog || {})[qDay()] || {};
    const pr = all.filter(b => b.att === false || (log[b.id] && log[b.id].st === 'present' && !log[b.id].out));
    return Math.max(1, pr.length || (appState.chairMode ? chList().length : all.length));
}
const qActive = q => q.list.filter(x => x.status === 'wait');
function qEta(entry) {   // وقت الانتظار المتوقع بالدقائق
    const q = qData(), ahead = qActive(q).filter(x => x.no < entry.no).length, busy = q.list.filter(x => x.status === 'serving' || x.status === 'called').length;
    return Math.ceil((ahead + busy) / qWorkers()) * qAvg() || 0;
}
function qMsg(x, kind) {
    const salon = (appState.salonInfo && appState.salonInfo.name) || 'الصالون', nm = (x.name || '').split(' ')[0];
    if (kind === 'call') return `أهلاً ${nm} 🌹\nدورك دلوقتي! رقم ${x.no} اتنادى عليه، اتفضل على ${x.chair || 'الكرسي'} في ${salon} 💈`;
    const ahead = qActive(qData()).filter(y => y.no < x.no).length, eta = qEta(x);
    return `أهلاً ${nm} 🌹 نورتنا في ${salon}\nرقمك: ${x.no}\nقدامك: ${ahead} ${ahead === 1 ? 'واحد' : 'أشخاص'}\n${eta > 0 ? 'الانتظار المتوقع: حوالي ' + eta + ' دقيقة ⏱️' : 'دورك هو الجاي، خليك قريب ⏱️'}\nهنبعتلك رسالة لما دورك يجي.`;
}
function qWa(x, kind) { const n = typeof gwPhone === 'function' ? gwPhone(x.phone) : ''; if (!n) return showToast('لا يوجد رقم واتساب لهذا العميل', 'error'); window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(qMsg(x, kind)), '_blank'); }
function qLookup(v) {
    const f = qFindClient(v), nm = byId('q-n'), bd = byId('q-bd'); if (!nm || !bd) return;
    if (f) { if (!nm.value.trim() || nm.dataset.auto === '1') { nm.value = f.name; nm.dataset.auto = '1'; } bd.innerHTML = `✓ عميل سابق: <b>${esc(f.name || 'بدون اسم')}</b> • ${f.visits} زيارة`; bd.className = 'text-xs text-emerald-300'; }
    else { if (nm.dataset.auto === '1') { nm.value = ''; nm.dataset.auto = ''; } bd.innerHTML = qDig(v).length >= 8 ? 'عميل جديد: اكتب اسمه وهيتسجل في العملاء' : ''; bd.className = 'text-xs text-gray-400'; }
}
let qCat = '';
function qPickCat(id) { qCat = qCat === id ? '' : id; document.querySelectorAll('#ask-box .q-cat').forEach(b => b.classList.toggle('on', b.dataset.id === qCat)); }
function qAddDlg() {
    const I = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2.5 text-white'; qCat = '';
    askBox('عميل جديد في الانتظار', `<style>#ask-box .q-cat{padding:7px 12px;border-radius:10px;border:1px solid rgba(228,192,106,.35);background:#0e0e14;color:#d1d5db;font-size:12px}#ask-box .q-cat.on{background:linear-gradient(180deg,#F4DB93,#DDB75C);color:#1a1405;font-weight:900}</style>
      <input id="q-p" type="tel" inputmode="tel" dir="ltr" class="${I}" placeholder="رقم الموبايل" oninput="qLookup(this.value)"><div id="q-bd" class="text-xs"></div>
      <input id="q-n" class="${I}" placeholder="الاسم" oninput="this.dataset.auto=''">
      <div class="text-gray-400 text-xs">عايز إيه؟</div><div class="flex flex-wrap gap-1.5">${qCatsByWork().map(c => `<button type="button" class="q-cat" data-id="${c.id}" onclick="qPickCat('${c.id}')">${esc(c.name)}</button>`).join('')}</div>`, d => {
        const phone = d.querySelector('#q-p').value.trim(), name = d.querySelector('#q-n').value.trim();
        if (!phone) { showToast('اكتب رقم الموبايل', 'error'); return false; }
        const known = qFindClient(phone), nm = name || (known && known.name) || '';
        if (!nm) { showToast('اكتب اسم العميل', 'error'); return false; }
        if (!known || !known.isClient) { appState.clients = appState.clients || []; if (!appState.clients.some(c => qDig(c.phone) === qDig(phone))) appState.clients.unshift({ id: 'c-' + Date.now(), name: nm, phone, createdAt: getTodayISO() }); }
        const cat = (appState.categories || []).find(c => c.id === qCat), q = qData(), e = { id: 'q' + Date.now().toString(36), no: ++q.seq, name: nm, phone, cat: qCat, svc: cat ? cat.name : '', at: new Date().toISOString(), status: 'wait' };
        q.list.push(e); logAudit('انتظار: رقم ' + e.no); saveState(); renderQueue(); try { renderClientsTable(); } catch (x) { } qWa(e, 'join');
    }, 'سجّل');
}
function qOpenInvoice(id) {   // يفتح شاشة الفاتورة وفيها بيانات العميل وقسمه
    const x = qData().list.find(y => y.id === id); if (!x) return;
    if (x.status === 'wait' || x.status === 'called') { x.status = 'serving'; saveState(); }
    if (typeof currentDraft !== 'undefined') { currentDraft.name = x.name; currentDraft.phone = x.phone; currentDraft.queueId = x.id; }
    switchTab('pos'); try {
        const n = byId('inv-client-name'), p = byId('inv-client-phone'); if (n) n.value = x.name; if (p) p.value = x.phone;
        currentDraft.name = x.name; currentDraft.phone = x.phone; currentDraft.queueId = x.id;
        if (x.cat) selectCategory(x.cat); else renderPOS(); lookupClientByPhone(x.phone);
    } catch (e) { console.error(e); }
    showToast('فاتورة رقم ' + x.no + ' - ' + x.name);
}
(function () {
    const si = window.saveInvoice; if (typeof si !== 'function') return;
    window.saveInvoice = saveInvoice = function () { const qid = currentDraft && currentDraft.queueId, n0 = (appState.invoices || []).length, r = si.apply(this, arguments); try { if (qid && (appState.invoices || []).length > n0) { const x = qData().list.find(y => y.id === qid); if (x) { x.status = 'done'; saveState(); } } } catch (e) { } return r; };
})();
function qCall(id) {
    const q = qData(), x = q.list.find(y => y.id === id); if (!x) return;
    const chairs = appState.chairMode ? chList().map(c => c.name) : [], bs = (appState.barbers || []).filter(b => !b.hidden && (typeof isPerf !== 'function' || isPerf(b)));
    const go = chair => { x.status = 'called'; x.chair = chair; x.calledAt = new Date().toISOString(); saveState(); renderQueue(); if (x.phone) qWa(x, 'call'); };
    const opts = (chairs.length ? chairs : bs.map(b => b.name)), I = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white';
    if (!opts.length) return go('');
    askBox('نادِ على رقم ' + x.no + ' - ' + esc(x.name), `<label class="text-gray-400 text-xs">يدخل على ${chairs.length ? 'أنهي كرسي' : 'أنهي مصفف شعر'}؟</label><select id="q-c" class="${I}">${opts.map(o => `<option>${esc(o)}</option>`).join('')}</select>`, d => { go(d.querySelector('#q-c').value); }, 'نادِ');
}
function qSet(id, st) { const x = qData().list.find(y => y.id === id); if (!x) return; x.status = st; saveState(); renderQueue(); }
function qDel(id) { askConfirm('تشيله من الانتظار؟', () => { const q = qData(); q.list = q.list.filter(x => x.id !== id); saveState(); renderQueue(); }, 'شيله'); }
function qBoard() {
    byId('q-board')?.remove(); const d = document.createElement('div'); d.id = 'q-board'; d.className = 'fixed inset-0 z-[160] bg-black flex flex-col items-center justify-center gap-6 p-6 text-center'; d.onclick = () => { clearInterval(d._t); d.remove(); };
    const paint = () => { const q = qData(), c = q.list.filter(x => x.status === 'called' || x.status === 'serving').slice(-3).reverse(), w = qActive(q).slice(0, 8);
        d.innerHTML = `<div class="text-gold font-black text-2xl">${esc((appState.salonInfo && appState.salonInfo.name) || '')}</div><div class="text-gray-400">دلوقتي</div>${c.map(x => `<div class="bg-panelbg border border-gold rounded-3xl px-10 py-5"><div class="text-gold font-black" style="font-size:72px;line-height:1">${x.no}</div><div class="text-white text-xl">${esc(x.chair || '')}</div></div>`).join('') || '<div class="text-gray-500 text-xl">—</div>'}<div class="text-gray-400 mt-4">الجاي</div><div class="flex flex-wrap justify-center gap-3">${w.map(x => `<span class="text-white text-3xl font-black border border-bordergold rounded-2xl px-5 py-2">${x.no}</span>`).join('') || '<span class="text-gray-500">لا يوجد أحد في الانتظار</span>'}</div><div class="text-gray-600 text-xs mt-6">اضغط في أي مكان للإغلاق</div>`; };
    paint(); d._t = setInterval(paint, 4000); document.body.appendChild(d);
}
function renderQueue() {
    const root = byId('view-queue'); if (!root) return; const q = qData(), card = 'bg-panelbg border border-bordergold rounded-2xl p-3 text-xs';
    const btn = (c, t, f) => `<button onclick="${f}" class="px-3 py-1.5 rounded-lg border ${c} text-xs font-bold">${t}</button>`;
    const waiting = qActive(q), live = q.list.filter(x => x.status === 'called' || x.status === 'serving'), fin = q.list.filter(x => x.status === 'done' || x.status === 'gone');
    const row = x => `<div class="${card} space-y-2"><div class="flex items-center gap-3"><div class="shrink-0 rounded-2xl bg-darkbg border border-gold text-gold font-black flex items-center justify-center" style="width:52px;height:52px;font-size:22px">${x.no}</div><div class="flex-1 min-w-0"><b class="text-white text-sm block truncate">${esc(x.name)}</b><span class="text-gray-400 block truncate">${esc(x.phone || '')}${x.svc ? ' • ' + esc(x.svc) : ''}</span></div><div class="text-left shrink-0"><div class="${QS[x.status][1]} font-bold">${QS[x.status][0]}${x.chair && x.status !== 'wait' ? ' • ' + esc(x.chair) : ''}</div>${x.status === 'wait' ? `<div class="text-gray-400">${qEta(x) > 0 ? '~' + qEta(x) + ' دقيقة' : 'الجاي'}</div>` : ''}</div></div>
      <div class="flex flex-wrap gap-2">${x.status === 'wait' ? btn('border-gold text-gold', 'نادِ عليه', `qCall('${x.id}')`) : ''}${x.status === 'called' ? btn('border-emerald-500 text-emerald-300', 'بدأ الشغل', `qSet('${x.id}','serving')`) + btn('border-bordergold text-gray-200', 'ابعت تاني', `qWa(qData().list.find(y=>y.id==='${x.id}'),'call')`) : ''}${(x.status === 'called' || x.status === 'serving') ? btn('border-gold text-gold', '🧾 فاتورته', `qOpenInvoice('${x.id}')`) : ''}${x.status === 'serving' ? btn('border-emerald-500 text-emerald-300', 'خلّص', `qSet('${x.id}','done')`) : ''}${(x.status === 'wait' || x.status === 'called') ? btn('border-red-800/60 text-red-300', 'مجاش', `qSet('${x.id}','gone')`) : ''}${x.status === 'wait' ? btn('border-gold text-gold', '🧾 فاتورته', `qOpenInvoice('${x.id}')`) : ''}${x.status === 'wait' && x.phone ? btn('border-bordergold text-gray-200', 'واتساب', `qWa(qData().list.find(y=>y.id==='${x.id}'),'join')`) : ''}${btn('border-bordergold text-gray-400', 'حذف', `qDel('${x.id}')`)}</div></div>`;
    root.innerHTML = `<div class="flex items-center gap-2"><h2 class="text-sm font-black text-gold flex-1">الانتظار</h2><button onclick="qBoard()" class="px-3 py-2 rounded-xl border border-bordergold text-gray-200 text-xs font-bold">📺 شاشة النداء</button><button onclick="qAddDlg()" class="px-4 py-2 rounded-xl bg-gold text-black font-black text-xs">+ عميل</button></div>
    <div class="grid grid-cols-3 gap-2 text-center"><div class="${card}"><div class="text-gray-400">منتظرين</div><div class="text-gold font-black text-lg">${waiting.length}</div></div><div class="${card}"><div class="text-gray-400">على الكراسي</div><div class="text-emerald-300 font-black text-lg">${live.length}</div></div><div class="${card}"><div class="text-gray-400">خلّصوا اليوم</div><div class="text-white font-black text-lg">${q.list.filter(x => x.status === 'done').length}</div></div></div>
    <div class="${card} flex items-center justify-between gap-2"><span class="text-gray-300">متوسط وقت الزبون الواحد (دقيقة)</span><input type="number" min="5" value="${qAvg()}" onchange="appState.queueAvg=Math.max(5,Number(this.value)||25);saveState();renderQueue()" class="w-20 bg-darkbg border border-bordergold rounded-lg px-2 py-1 text-white text-center"></div>
    ${live.map(row).join('')}${waiting.map(row).join('')}${(live.length + waiting.length) ? '' : '<p class="text-gray-400 text-center py-6">لا يوجد أحد في الانتظار حاليًا.</p>'}
    ${fin.length ? `<details class="${card}"><summary class="text-gray-300 cursor-pointer">اللي خلّصوا ومجوش (${fin.length})</summary><div class="space-y-2 mt-2">${fin.map(row).join('')}</div></details>` : ''}`;
}
(function () { const ra = window.renderAll; window.renderAll = renderAll = function () { const r = ra.apply(this, arguments); try { if (!byId('view-queue').classList.contains('hidden')) renderQueue(); } catch (e) { } return r; }; const st = window.switchTab; window.switchTab = switchTab = function (t) { const r = st.apply(this, arguments); if (t === 'queue') try { renderQueue(); } catch (e) { } return r; }; })();
