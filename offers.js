// ===================== العروض المؤقتة: سعر العرض بيتطبق لوحده في الكاشير وبينتهي بتاريخه =====================
const OF_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ofToday = () => localISO(new Date(Date.now() - BIZ_SHIFT));
function ofActive(o, day) {
    day = day || ofToday(); if (!o || o.on === false) return false;
    if (o.from && day < o.from) return false; if (o.to && day > o.to) return false;
    if (o.days && o.days.length && !o.days.includes(new Date(day + 'T12:00:00').getDay())) return false; return true;
}
function ofPrice(o, base) { base = Number(base); const v = Number(o.value) || 0; return Math.max(0, Math.round(o.type === 'pct' ? base * (1 - v / 100) : o.type === 'amt' ? base - v : v)); }
function ofFor(itemId) {   // أرخص عرض شغال على الخدمة دي
    const it = (appState.catalog || []).find(i => i.id === itemId); if (!it) return null; let best = null;
    (appState.offers || []).forEach(o => { if (!ofActive(o)) return; if (!(o.all || (o.itemIds || []).includes(itemId))) return; const p = ofPrice(o, it.price); if (p < Number(it.price) && (!best || p < best.price)) best = { o, price: p, base: Number(it.price) }; });
    return best;
}
(function () {
    const add = window.addServiceToDraft;
    window.addServiceToDraft = addServiceToDraft = function (itemId) {
        const had = (currentDraft.items || []).some(x => x.itemId === itemId), r = add.apply(this, arguments);
        try { if (!had) { const l = currentDraft.items.find(x => x.itemId === itemId && x.kind !== 'product'), f = l && ofFor(itemId); if (l && f && !l.offer) { l.origPrice = l.price; l.price = f.price; l.offer = f.o.name; renderPOS(); } } } catch (e) { console.error(e); }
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
    const what = o.all ? 'كل الخدمات' : (o.itemIds || []).map(id => ((appState.catalog || []).find(i => i.id === id) || {}).name).filter(Boolean).join('، ') || '—';
    const when = (o.from || o.to ? (o.from || '…') + ' → ' + (o.to || '…') : 'من غير تاريخ') + (o.days && o.days.length ? ' • ' + o.days.map(d => OF_DAYS[d]).join('، ') : '');
    return `${esc(what)} • ${w} • ${when}`;
}
function ofOpen() {
    byId('of-box')?.remove(); const d = document.createElement('div'); d.id = 'of-box'; d.className = 'fixed inset-0 z-[140] bg-black/80 flex items-center justify-center p-4';
    const L = appState.offers || [];
    d.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl max-w-md w-full max-h-[88vh] overflow-y-auto p-5 space-y-3 text-sm"><div class="flex justify-between items-center"><h3 class="font-black text-gold">العروض</h3><button onclick="byId('of-box').remove()" class="text-gray-400 text-lg">✕</button></div>
    ${L.map(o => `<div class="bg-darkbg border ${ofActive(o) ? 'border-emerald-500/60' : 'border-bordergold'} rounded-xl p-3 space-y-1.5"><div class="flex justify-between"><b class="text-white">${esc(o.name)}</b><span class="text-[11px] ${ofActive(o) ? 'text-emerald-400' : 'text-gray-500'}">${o.on === false ? 'موقوف' : ofActive(o) ? 'شغال دلوقتي' : (o.to && o.to < ofToday() ? 'انتهى' : 'مش في وقته')}</span></div><div class="text-[11px] text-gray-400">${ofDesc(o)}</div><div class="flex gap-2"><button onclick="ofToggle('${o.id}')" class="px-3 py-1 rounded-lg border border-bordergold text-gray-200 text-xs">${o.on === false ? 'شغّل' : 'وقّف'}</button><button onclick="ofForm('${o.id}')" class="px-3 py-1 rounded-lg border border-bordergold text-gray-200 text-xs">تعديل</button><button onclick="ofDel('${o.id}')" class="px-3 py-1 rounded-lg border border-red-800/60 text-red-300 text-xs">حذف</button></div></div>`).join('') || '<p class="text-gray-400 text-xs">مفيش عروض لسه. العرض بيغيّر سعر الخدمة في الكاشير وبس طول مدته، والسعر الأصلي بيفضل زي ما هو.</p>'}
    <button onclick="ofForm()" class="w-full bg-gold text-black font-black py-2.5 rounded-xl">+ عرض جديد</button></div>`;
    document.body.appendChild(d);
}
function ofToggle(id) { const o = (appState.offers || []).find(x => x.id === id); if (!o) return; o.on = o.on === false; saveState(); ofOpen(); renderAll(); }
function ofDel(id) { askConfirm('تحذف العرض ده؟', () => { appState.offers = (appState.offers || []).filter(x => x.id !== id); saveState(); ofOpen(); renderAll(); }, 'احذف'); }
function ofForm(id) {
    const o = id ? (appState.offers || []).find(x => x.id === id) : null, I = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white', sel = o ? (o.itemIds || []) : [];
    askBox(o ? 'تعديل عرض' : 'عرض جديد', `<div class="space-y-2 max-h-[60vh] overflow-y-auto">
      <input id="of-name" value="${esc(o ? o.name : '')}" placeholder="اسم العرض (مثلاً: عرض الأسبوع)" class="${I}">
      <div class="grid grid-cols-2 gap-2"><select id="of-type" class="${I}"><option value="price" ${o && o.type === 'price' ? 'selected' : ''}>سعر ثابت</option><option value="pct" ${o && o.type === 'pct' ? 'selected' : ''}>خصم %</option><option value="amt" ${o && o.type === 'amt' ? 'selected' : ''}>خصم مبلغ</option></select><input id="of-val" type="number" min="0" value="${o ? o.value : ''}" placeholder="القيمة" class="${I}"></div>
      <div class="grid grid-cols-2 gap-2"><label class="text-[11px] text-gray-400">من<input id="of-from" type="date" value="${o ? o.from || '' : ''}" class="${I}"></label><label class="text-[11px] text-gray-400">إلى<input id="of-to" type="date" value="${o ? o.to || '' : ''}" class="${I}"></label></div>
      <div class="text-[11px] text-gray-400">أيام معينة (سيبها فاضية = كل الأيام)</div><div class="flex flex-wrap gap-1.5">${OF_DAYS.map((n, i) => `<label class="text-xs text-gray-200 bg-darkbg border border-bordergold rounded-lg px-2 py-1"><input type="checkbox" class="of-day" value="${i}" ${o && (o.days || []).includes(i) ? 'checked' : ''}> ${n}</label>`).join('')}</div>
      <label class="text-xs text-gray-200 flex gap-2 items-center"><input type="checkbox" id="of-all" ${o && o.all ? 'checked' : ''}> على كل الخدمات</label>
      <div class="text-[11px] text-gray-400">أو اختار الخدمات:</div><div class="space-y-1">${(appState.catalog || []).filter(i => !i.hidden).map(i => `<label class="flex justify-between text-xs text-gray-200 bg-darkbg border border-bordergold/60 rounded-lg px-2 py-1"><span><input type="checkbox" class="of-item" value="${i.id}" ${sel.includes(i.id) ? 'checked' : ''}> ${esc(i.name)}</span><span class="text-gold">${i.price}</span></label>`).join('')}</div></div>`, d => {
        const name = d.querySelector('#of-name').value.trim(), val = Number(d.querySelector('#of-val').value), type = d.querySelector('#of-type').value, all = d.querySelector('#of-all').checked, items = [...d.querySelectorAll('.of-item:checked')].map(x => x.value), days = [...d.querySelectorAll('.of-day:checked')].map(x => Number(x.value)), from = d.querySelector('#of-from').value, to = d.querySelector('#of-to').value;
        if (!name) { showToast('اكتب اسم العرض', 'error'); return false; } if (!(val >= 0) || d.querySelector('#of-val').value === '') { showToast('اكتب قيمة العرض', 'error'); return false; }
        if (type === 'pct' && val > 100) { showToast('النسبة لازم تكون 100 أو أقل', 'error'); return false; } if (!all && !items.length) { showToast('اختار خدمة أو فعّل كل الخدمات', 'error'); return false; }
        if (from && to && to < from) { showToast('تاريخ النهاية قبل البداية', 'error'); return false; }
        const rec = o || { id: 'of' + Date.now().toString(36), on: true }; Object.assign(rec, { name, type, value: val, all, itemIds: items, days, from, to });
        appState.offers = appState.offers || []; if (!o) appState.offers.unshift(rec); logAudit('عرض: ' + name); saveState(); renderAll(); setTimeout(ofOpen, 0);
    }, 'حفظ');
}
(function () {
    const f = () => { const h = byId('cat-svc-head'); if (h && !byId('of-btn')) { const b = document.createElement('button'); b.id = 'of-btn'; b.onclick = ofOpen; b.className = 'bg-darkbg border border-gold text-gold font-black px-3 py-2 rounded-xl text-xs'; b.textContent = '🏷️ العروض'; h.appendChild(b); } };
    const ra = window.renderAll; window.renderAll = renderAll = function () { const r = ra.apply(this, arguments); try { f(); } catch (e) { } return r; };
})();
