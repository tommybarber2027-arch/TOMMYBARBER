(function(){const st=document.createElement('style');st.textContent='#of-form input:checked+.of-chip{background:linear-gradient(180deg,#F4DB93,#DDB75C);color:#1a1405;font-weight:900;border-color:#DDB75C}';document.head.appendChild(st)})();
// ===================== العروض المؤقتة: سعر العرض بيتطبق لوحده في الكاشير وبينتهي بتاريخه =====================
const OF_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ofToday = () => localISO(new Date(Date.now() - BIZ_SHIFT));
function ofActive(o, day) {
    day = day || ofToday(); if (!o || o.on === false) return false;
    if (o.from && day < o.from) return false; if (o.to && day > o.to) return false;
    if (o.days && o.days.length && !o.days.includes(new Date(day + 'T12:00:00').getDay())) return false; return true;
}
function ofPrice(o, base) { base = Number(base); const v = Number(o.value) || 0; return Math.max(0, Math.round(o.type === 'pct' ? base * (1 - v / 100) : o.type === 'amt' ? base - v : v)); }
const ofItem = id => (appState.catalog || []).find(i => i.id === id) || (typeof prodById === 'function' ? prodById(id) : null);
function ofFor(itemId) {   // أرخص عرض شغال على الخدمة/المنتج ده
    const it = ofItem(itemId); if (!it) return null; let best = null;
    (appState.offers || []).forEach(o => { if (!ofActive(o)) return; if (!(o.all || (o.itemIds || []).includes(itemId))) return; const p = ofPrice(o, it.price); if (p < Number(it.price) && (!best || p < best.price)) best = { o, price: p, base: Number(it.price) }; });
    return best;
}
(function () {
    const add = window.addServiceToDraft;
    window.addServiceToDraft = addServiceToDraft = function (itemId) {
        const had = (currentDraft.items || []).some(x => x.itemId === itemId), r = add.apply(this, arguments);
        try { if (!had) { const l = currentDraft.items.find(x => x.itemId === itemId), f = l && ofFor(itemId); if (l && f && !l.offer) { l.origPrice = l.price; l.price = f.price; l.offer = f.o.name; renderPOS(); } } } catch (e) { console.error(e); }
        return r;
    };
    const rc = window.renderPOSCatalog;
    window.renderPOSCatalog = renderPOSCatalog = function () {
        const r = rc.apply(this, arguments);
        try { document.querySelectorAll('#pos-items-grid > button').forEach(b => { const m = (b.getAttribute('onclick') || '').match(/addServiceToDraft\('([^']+)'\)/); const f = m && ofFor(m[1]); if (!f) return; const sp = b.querySelector('span.text-gold'); if (sp) sp.outerHTML = `<span class="text-sm font-black text-emerald-300"><s class="text-gray-500 text-[11px] font-normal">${f.base}</s> ${f.price}</span>`; const t = document.createElement('span'); t.className = 'absolute top-2 left-2 bg-emerald-500 text-black text-[9px] font-black rounded-full px-1.5 py-0.5'; t.textContent = 'عرض'; b.appendChild(t); }); } catch (e) { console.error(e); }
        return r;
    };
})();
function ofDesc(o) {
    const w = o.type === 'pct' ? 'خصم ' + o.value + '%' : o.type === 'amt' ? 'خصم ' + o.value + ' ج' : 'بسعر ' + o.value + ' ج';
    const what = o.all ? 'كل الخدمات والمنتجات' : (o.itemIds || []).map(id => (ofItem(id) || {}).name).filter(Boolean).join('، ') || '—';
    const when = (o.from || o.to ? (o.from || '…') + ' → ' + (o.to || '…') : 'من غير تاريخ') + (o.days && o.days.length ? ' • ' + o.days.map(d => OF_DAYS[d]).join('، ') : '');
    return `${esc(what)} • ${w} • ${when}`;
}
function ofOpen() {
    byId('of-box')?.remove(); const d = document.createElement('div'); d.id = 'of-box'; d.className = 'fixed inset-0 z-[140] bg-black/80 flex items-center justify-center p-4'; d.addEventListener('click', e => { if (e.target === d) d.remove(); });
    const L = appState.offers || [];
    d.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl max-w-md w-full overflow-y-auto p-4 space-y-3 text-sm" style="max-height:88vh"><div class="flex justify-between items-center sticky top-0 bg-panelbg pb-2"><h3 class="font-black text-gold">العروض</h3><button onclick="byId('of-box').remove()" class="px-3 py-1 rounded-lg border border-bordergold text-gray-200">إغلاق</button></div>
    ${L.map(o => `<div class="bg-darkbg border ${ofActive(o) ? 'border-emerald-500/60' : 'border-bordergold'} rounded-xl p-3 space-y-1.5"><div class="flex justify-between"><b class="text-white">${esc(o.name)}</b><span class="text-[11px] ${ofActive(o) ? 'text-emerald-400' : 'text-gray-500'}">${o.on === false ? 'موقوف' : ofActive(o) ? 'فعّال الآن' : (o.to && o.to < ofToday() ? 'انتهى' : 'خارج موعده')}</span></div><div class="text-[11px] text-gray-400">${ofDesc(o)}</div><div class="flex gap-2"><button onclick="ofToggle('${o.id}')" class="px-3 py-1 rounded-lg border border-bordergold text-gray-200 text-xs">${o.on === false ? 'شغّل' : 'وقّف'}</button><button onclick="ofForm('${o.id}')" class="px-3 py-1 rounded-lg border border-bordergold text-gray-200 text-xs">تعديل</button><button onclick="ofDel('${o.id}')" class="px-3 py-1 rounded-lg border border-red-800/60 text-red-300 text-xs">حذف</button></div></div>`).join('') || '<p class="text-gray-400 text-xs">لا توجد عروض مسجَّلة بعد. العرض يغيّر سعر الخدمة في الكاشير فقط طوال مدته، ويبقى السعر الأصلي كما هو.</p>'}
    <button onclick="ofForm()" class="w-full bg-gold text-black font-black py-2.5 rounded-xl">+ عرض جديد</button></div>`;
    document.body.appendChild(d);
}
function ofToggle(id) { const o = (appState.offers || []).find(x => x.id === id); if (!o) return; o.on = o.on === false; saveState(); ofOpen(); renderAll(); }
function ofDel(id) { askConfirm('تحذف العرض ده؟', () => { appState.offers = (appState.offers || []).filter(x => x.id !== id); saveState(); ofOpen(); renderAll(); }, 'احذف'); }
function ofForm(id) {
    const o = id ? (appState.offers || []).find(x => x.id === id) : null, I = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white text-sm', sel = o ? (o.itemIds || []) : [];
    byId('of-form')?.remove(); const d = document.createElement('div'); d.id = 'of-form'; d.className = 'fixed inset-0 z-[150] bg-black/80 flex items-end sm:items-center justify-center sm:p-4';
    const chip = (cls, v, on, t) => `<label class="cursor-pointer"><input type="checkbox" class="${cls}" style="display:none" value="${v}" ${on ? 'checked' : ''}><span class="of-chip block px-2.5 py-1.5 rounded-lg border border-bordergold bg-darkbg text-gray-300 text-xs">${t}</span></label>`;
    d.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-t-2xl sm:rounded-2xl w-full max-w-md flex flex-col" style="max-height:90vh">
      <div class="flex items-center justify-between gap-2 p-3 border-b border-bordergold"><button type="button" id="of-x" class="px-4 py-2 rounded-xl border border-bordergold text-gray-300 text-sm">إلغاء</button><b class="text-gold">${o ? 'تعديل عرض' : 'عرض جديد'}</b><button type="button" id="of-ok" class="px-5 py-2 rounded-xl bg-gold text-black font-black text-sm">حفظ</button></div>
      <div class="p-3 space-y-2.5 overflow-y-auto" style="-webkit-overflow-scrolling:touch">
        <input id="of-name" value="${esc(o ? o.name : '')}" placeholder="اسم العرض (مثلاً: عرض الأسبوع)" class="${I}">
        <div class="grid grid-cols-2 gap-2"><select id="of-type" class="${I}"><option value="price" ${o && o.type === 'price' ? 'selected' : ''}>سعر ثابت</option><option value="pct" ${o && o.type === 'pct' ? 'selected' : ''}>خصم %</option><option value="amt" ${o && o.type === 'amt' ? 'selected' : ''}>خصم مبلغ</option></select><input id="of-val" type="number" min="0" value="${o ? o.value : ''}" placeholder="القيمة" class="${I}"></div>
        <div class="grid grid-cols-2 gap-2"><label class="text-[11px] text-gray-400">من<input id="of-from" type="date" value="${o ? o.from || '' : ''}" class="${I}"></label><label class="text-[11px] text-gray-400">إلى<input id="of-to" type="date" value="${o ? o.to || '' : ''}" class="${I}"></label></div>
        <div class="text-[11px] text-gray-400">أيام معينة (من غير اختيار = كل الأيام)</div><div class="flex flex-wrap gap-1.5">${OF_DAYS.map((n, i) => chip('of-day', i, o && (o.days || []).includes(i), n)).join('')}</div>
        <div class="text-[11px] text-gray-400">العرض على إيه؟</div><div class="flex flex-wrap gap-1.5">${chip('of-all', 'all', o && o.all, 'كل الخدمات والمنتجات')}</div>
        ${(appState.categories || []).map(c => { const list = c.id === (typeof PROD_CAT !== 'undefined' ? PROD_CAT : '') ? (typeof prodActive === 'function' ? prodActive() : []) : (appState.catalog || []).filter(i => !i.hidden && i.category === c.id); return list.length ? `<div class="text-xs font-black text-gold pt-1">${esc(c.name)}</div><div class="flex flex-wrap gap-1.5">${list.map(i => chip('of-item', i.id, sel.includes(i.id), esc(i.name) + ' <span class="opacity-70">' + i.price + '</span>')).join('')}</div>` : ''; }).join('')}
      </div></div>`;
    document.body.appendChild(d);
    const close = () => d.remove(); d.querySelector('#of-x').onclick = close; d.addEventListener('click', e => { if (e.target === d) close(); });
    d.querySelector('#of-ok').onclick = () => {
        const name = d.querySelector('#of-name').value.trim(), val = Number(d.querySelector('#of-val').value), type = d.querySelector('#of-type').value, all = d.querySelector('.of-all').checked, items = [...d.querySelectorAll('.of-item:checked')].map(x => x.value), days = [...d.querySelectorAll('.of-day:checked')].map(x => Number(x.value)), from = d.querySelector('#of-from').value, to = d.querySelector('#of-to').value;
        if (!name) return showToast('اكتب اسم العرض', 'error'); if (d.querySelector('#of-val').value === '' || !(val >= 0)) return showToast('اكتب قيمة العرض', 'error');
        if (type === 'pct' && val > 100) return showToast('النسبة لازم تكون 100 أو أقل', 'error'); if (!all && !items.length) return showToast('اختار خدمة أو "كل الخدمات"', 'error');
        if (from && to && to < from) return showToast('تاريخ النهاية قبل البداية', 'error');
        const rec = o || { id: 'of' + Date.now().toString(36), on: true }; Object.assign(rec, { name, type, value: val, all, itemIds: items, days, from, to });
        appState.offers = appState.offers || []; if (!o) appState.offers.unshift(rec); logAudit('عرض: ' + name); saveState(); renderAll(); close(); ofOpen();
    };
}
(function () {
    const f = () => { const h = byId('cat-svc-head'); if (h && !byId('of-btn')) { const b = document.createElement('button'); b.id = 'of-btn'; b.onclick = ofOpen; b.className = 'bg-darkbg border border-gold text-gold font-black px-3 py-2 rounded-xl text-xs'; b.textContent = '🏷️ العروض'; h.appendChild(b); } };
    const ra = window.renderAll; window.renderAll = renderAll = function () { const r = ra.apply(this, arguments); try { f(); } catch (e) { } return r; };
})();
