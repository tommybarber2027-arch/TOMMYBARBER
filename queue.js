// ===================== الانتظار (طابور الزباين اللي من غير حجز) =====================
// appState.queue = { day, seq, list:[{id,no,name,phone,svc,at,status:'wait'|'called'|'serving'|'done'|'gone',chair,barberId,calledAt}] }  | الترقيم بيبدأ من 1 كل يوم
const QS = { wait: ['منتظر', 'text-amber-300'], called: ['اتنادى عليه', 'text-sky-300'], serving: ['على الكرسي', 'text-emerald-300'], done: ['خلّص', 'text-gray-400'], gone: ['مجاش', 'text-red-300'] };
const qDay = () => localISO(new Date(Date.now() - BIZ_SHIFT));
function qData() {
    const q = appState.queue = appState.queue || { day: '', seq: 0, list: [] };
    if (q.day !== qDay()) { q.day = qDay(); q.seq = 0; q.list = []; }   // يوم جديد = ترقيم جديد
    return q;
}
const qAvg = () => Number(appState.queueAvg) > 0 ? Number(appState.queueAvg) : 25;
function qWorkers() {   // عدد الشغالين النهارده (اللي حاضر، ولو مفيش تسجيل حضور: كل الحلاقين)
    const all = (appState.barbers || []).filter(b => !b.hidden && (typeof isPerf !== 'function' || isPerf(b))), log = (appState.attendanceLog || {})[qDay()] || {};
    const pr = all.filter(b => log[b.id] && log[b.id].st === 'present' && !log[b.id].out);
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
function qWa(x, kind) { const n = typeof gwPhone === 'function' ? gwPhone(x.phone) : ''; if (!n) return showToast('مفيش رقم واتساب للعميل ده', 'error'); window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(qMsg(x, kind)), '_blank'); }
function qAddDlg() {
    const I = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white';
    askBox('عميل جديد في الانتظار', `<input id="q-n" class="${I}" placeholder="الاسم"><input id="q-p" type="tel" inputmode="tel" class="${I}" placeholder="رقم الموبايل (للواتساب)"><input id="q-s" class="${I}" placeholder="عايز إيه؟ (اختياري)">
      <select id="q-b" class="${I}"><option value="">أي حلاق</option>${(appState.barbers || []).filter(b => !b.hidden && (typeof isPerf !== 'function' || isPerf(b))).map(b => `<option value="${b.id}">${esc(b.name)}</option>`).join('')}</select>`, d => {
        const name = d.querySelector('#q-n').value.trim(), phone = d.querySelector('#q-p').value.trim();
        if (!name && !phone) { showToast('اكتب اسم أو رقم', 'error'); return false; }
        const q = qData(), e = { id: 'q' + Date.now().toString(36), no: ++q.seq, name: name || ('رقم ' + q.seq), phone, svc: d.querySelector('#q-s').value.trim(), barberId: d.querySelector('#q-b').value, at: new Date().toISOString(), status: 'wait' };
        q.list.push(e); logAudit('انتظار: رقم ' + e.no); saveState(); renderQueue(); if (phone) setTimeout(() => qWa(e, 'join'), 0); else showToast('رقمه ' + e.no + '، قدامه ' + (qActive(q).length - 1));
    }, 'سجّل');
}
function qCall(id) {
    const q = qData(), x = q.list.find(y => y.id === id); if (!x) return;
    const chairs = appState.chairMode ? chList().map(c => c.name) : [], bs = (appState.barbers || []).filter(b => !b.hidden && (typeof isPerf !== 'function' || isPerf(b)));
    const go = chair => { x.status = 'called'; x.chair = chair; x.calledAt = new Date().toISOString(); saveState(); renderQueue(); if (x.phone) qWa(x, 'call'); };
    const opts = (chairs.length ? chairs : bs.map(b => b.name)), I = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white';
    if (!opts.length) return go('');
    askBox('نادِ على رقم ' + x.no + ' - ' + esc(x.name), `<label class="text-gray-400 text-xs">يدخل على ${chairs.length ? 'أنهي كرسي' : 'أنهي حلاق'}؟</label><select id="q-c" class="${I}">${opts.map(o => `<option>${esc(o)}</option>`).join('')}</select>`, d => { go(d.querySelector('#q-c').value); }, 'نادِ');
}
function qSet(id, st) { const x = qData().list.find(y => y.id === id); if (!x) return; x.status = st; saveState(); renderQueue(); }
function qDel(id) { askConfirm('تشيله من الانتظار؟', () => { const q = qData(); q.list = q.list.filter(x => x.id !== id); saveState(); renderQueue(); }, 'شيله'); }
function qBoard() {
    byId('q-board')?.remove(); const d = document.createElement('div'); d.id = 'q-board'; d.className = 'fixed inset-0 z-[160] bg-black flex flex-col items-center justify-center gap-6 p-6 text-center'; d.onclick = () => { clearInterval(d._t); d.remove(); };
    const paint = () => { const q = qData(), c = q.list.filter(x => x.status === 'called' || x.status === 'serving').slice(-3).reverse(), w = qActive(q).slice(0, 8);
        d.innerHTML = `<div class="text-gold font-black text-2xl">${esc((appState.salonInfo && appState.salonInfo.name) || '')}</div><div class="text-gray-400">دلوقتي</div>${c.map(x => `<div class="bg-panelbg border border-gold rounded-3xl px-10 py-5"><div class="text-gold font-black" style="font-size:72px;line-height:1">${x.no}</div><div class="text-white text-xl">${esc(x.chair || '')}</div></div>`).join('') || '<div class="text-gray-500 text-xl">—</div>'}<div class="text-gray-400 mt-4">الجاي</div><div class="flex flex-wrap justify-center gap-3">${w.map(x => `<span class="text-white text-3xl font-black border border-bordergold rounded-2xl px-5 py-2">${x.no}</span>`).join('') || '<span class="text-gray-500">مفيش حد منتظر</span>'}</div><div class="text-gray-600 text-xs mt-6">اضغط في أي مكان للإغلاق</div>`; };
    paint(); d._t = setInterval(paint, 4000); document.body.appendChild(d);
}
function renderQueue() {
    const root = byId('view-queue'); if (!root) return; const q = qData(), card = 'bg-panelbg border border-bordergold rounded-2xl p-3 text-xs';
    const btn = (c, t, f) => `<button onclick="${f}" class="px-3 py-1.5 rounded-lg border ${c} text-xs font-bold">${t}</button>`;
    const waiting = qActive(q), live = q.list.filter(x => x.status === 'called' || x.status === 'serving'), fin = q.list.filter(x => x.status === 'done' || x.status === 'gone');
    const row = x => `<div class="${card} space-y-2"><div class="flex items-center gap-3"><div class="shrink-0 rounded-2xl bg-darkbg border border-gold text-gold font-black flex items-center justify-center" style="width:52px;height:52px;font-size:22px">${x.no}</div><div class="flex-1 min-w-0"><b class="text-white text-sm block truncate">${esc(x.name)}</b><span class="text-gray-400 block truncate">${esc(x.phone || '')}${x.svc ? ' • ' + esc(x.svc) : ''}${x.barberId ? ' • ' + esc(((appState.barbers || []).find(b => b.id === x.barberId) || {}).name || '') : ''}</span></div><div class="text-left shrink-0"><div class="${QS[x.status][1]} font-bold">${QS[x.status][0]}${x.chair && x.status !== 'wait' ? ' • ' + esc(x.chair) : ''}</div>${x.status === 'wait' ? `<div class="text-gray-400">${qEta(x) > 0 ? '~' + qEta(x) + ' دقيقة' : 'الجاي'}</div>` : ''}</div></div>
      <div class="flex flex-wrap gap-2">${x.status === 'wait' ? btn('border-gold text-gold', 'نادِ عليه', `qCall('${x.id}')`) : ''}${x.status === 'called' ? btn('border-emerald-500 text-emerald-300', 'بدأ الشغل', `qSet('${x.id}','serving')`) + btn('border-bordergold text-gray-200', 'ابعت تاني', `qWa(qData().list.find(y=>y.id==='${x.id}'),'call')`) : ''}${x.status === 'serving' ? btn('border-emerald-500 text-emerald-300', 'خلّص', `qSet('${x.id}','done')`) : ''}${(x.status === 'wait' || x.status === 'called') ? btn('border-red-800/60 text-red-300', 'مجاش', `qSet('${x.id}','gone')`) : ''}${x.status === 'wait' && x.phone ? btn('border-bordergold text-gray-200', 'واتساب', `qWa(qData().list.find(y=>y.id==='${x.id}'),'join')`) : ''}${btn('border-bordergold text-gray-400', 'حذف', `qDel('${x.id}')`)}</div></div>`;
    root.innerHTML = `<div class="flex items-center gap-2"><h2 class="text-sm font-black text-gold flex-1">الانتظار</h2><button onclick="qBoard()" class="px-3 py-2 rounded-xl border border-bordergold text-gray-200 text-xs font-bold">📺 شاشة النداء</button><button onclick="qAddDlg()" class="px-4 py-2 rounded-xl bg-gold text-black font-black text-xs">+ عميل</button></div>
    <div class="grid grid-cols-3 gap-2 text-center"><div class="${card}"><div class="text-gray-400">منتظرين</div><div class="text-gold font-black text-lg">${waiting.length}</div></div><div class="${card}"><div class="text-gray-400">على الكراسي</div><div class="text-emerald-300 font-black text-lg">${live.length}</div></div><div class="${card}"><div class="text-gray-400">خلّصوا اليوم</div><div class="text-white font-black text-lg">${q.list.filter(x => x.status === 'done').length}</div></div></div>
    <div class="${card} flex items-center justify-between gap-2"><span class="text-gray-300">متوسط وقت الزبون الواحد (دقيقة)</span><input type="number" min="5" value="${qAvg()}" onchange="appState.queueAvg=Math.max(5,Number(this.value)||25);saveState();renderQueue()" class="w-20 bg-darkbg border border-bordergold rounded-lg px-2 py-1 text-white text-center"></div>
    ${live.map(row).join('')}${waiting.map(row).join('')}${(live.length + waiting.length) ? '' : '<p class="text-gray-400 text-center py-6">مفيش حد منتظر دلوقتي.</p>'}
    ${fin.length ? `<details class="${card}"><summary class="text-gray-300 cursor-pointer">اللي خلّصوا ومجوش (${fin.length})</summary><div class="space-y-2 mt-2">${fin.map(row).join('')}</div></details>` : ''}`;
}
(function () { const ra = window.renderAll; window.renderAll = renderAll = function () { const r = ra.apply(this, arguments); try { if (!byId('view-queue').classList.contains('hidden')) renderQueue(); } catch (e) { } return r; }; const st = window.switchTab; window.switchTab = switchTab = function (t) { const r = st.apply(this, arguments); if (t === 'queue') try { renderQueue(); } catch (e) { } return r; }; })();
