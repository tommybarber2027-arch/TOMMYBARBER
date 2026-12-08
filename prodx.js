// ===================== المنتجات: باركود + تاريخ صلاحية =====================
const pxDays = d => d ? Math.round((new Date(d + 'T12:00:00') - new Date(getTodayISO() + 'T12:00:00')) / 86400000) : null;
function pxExpState(p) { const n = pxDays(p.expiry); if (n === null) return null; return n < 0 ? { c: 'text-red-400', t: 'منتهي من ' + (-n) + ' يوم', lvl: 2 } : n <= 30 ? { c: 'text-amber-300', t: 'ينتهي بعد ' + n + ' يوم', lvl: 1 } : { c: 'text-gray-400', t: 'صلاحية لحد ' + p.expiry, lvl: 0 }; }
function pxByCode(code) { code = String(code || '').trim(); return code ? (appState.products || []).find(p => !p.hidden && p.barcode && p.barcode === code) : null; }
function pxAddByCode(code) {
    const p = pxByCode(code); if (!p) return false;
    const go = () => { addServiceToDraft(p.id); showToast('اتضاف: ' + p.name); };
    const e = pxExpState(p); if (e && e.lvl === 2) askConfirm(p.name + ' صلاحيته انتهت (' + p.expiry + '). تبيعه برضه؟', go, 'بيع'); else go();
    return true;
}
// سكانر الباركود (جهاز USB/بلوتوث يكتب الكود ثم يضغط Enter): يعمل تلقائيًا دون أي تغيير في شكل الشاشة، وفقط عندما لا توجد خانة كتابة مفتوحة
(function () {
    let buf = '', last = 0;
    document.addEventListener('keydown', e => {
        const t = e.target, tag = t && t.tagName; if (/INPUT|TEXTAREA|SELECT/.test(tag || '') || e.ctrlKey || e.metaKey || e.altKey) return;
        const v = byId('view-pos'); if (!v || v.classList.contains('hidden') || !currentUser) return;
        const now = Date.now(); if (now - last > 80) buf = ''; last = now;
        if (e.key === 'Enter') { if (buf.length >= 4 && pxAddByCode(buf)) e.preventDefault(); buf = ''; return; }
        if (e.key.length === 1) buf += e.key;
    });
})();
// تحذير صلاحية لما المنتج يتضاف للفاتورة من الشاشة
(function () {
    const add = window.addServiceToDraft;
    window.addServiceToDraft = addServiceToDraft = function (id) { const p = typeof prodById === 'function' ? prodById(id) : null, e = p && pxExpState(p); if (e && e.lvl >= 1 && !(currentDraft.items || []).some(x => x.itemId === id)) showToast(p.name + ': ' + e.t, e.lvl === 2 ? 'error' : undefined); return add.apply(this, arguments); };
    const rp = window.renderProducts;
    window.renderProducts = renderProducts = function () {
        const r = rp.apply(this, arguments);
        try { (appState.products || []).forEach(p => { const b = document.querySelector(`#prod-root button[onclick="prodBuyDlg('${p.id}')"]`), card = b && b.closest('.bg-panelbg'); if (!card || card.querySelector('.px-b')) return; const e = pxExpState(p), bits = []; if (p.barcode) bits.push(`<span class="text-gray-400">باركود: <b class="text-gray-200">${esc(p.barcode)}</b></span>`); if (e) bits.push(`<span class="${e.c}">${e.t}</span>`); if (bits.length) { const d = document.createElement('div'); d.className = 'px-b flex flex-wrap gap-x-4 gap-y-1'; d.innerHTML = bits.join(''); card.insertBefore(d, card.children[2] || null); } }); } catch (x) { console.error(x); }
        return r;
    };
})();
// كارت تنبيه الصلاحية في ملخص اليوم
function pxAlerts() {
    const v = byId('view-reports'); if (!v) return; let c = byId('px-exp'); const L = (appState.products || []).filter(p => !p.hidden && p.expiry && stockOf(p.id) > 0).map(p => ({ p, e: pxExpState(p) })).filter(x => x.e && x.e.lvl >= 1).sort((a, b) => pxDays(a.p.expiry) - pxDays(b.p.expiry));
    if (!L.length) { if (c) c.remove(); return; }
    if (!c) { c = document.createElement('div'); c.id = 'px-exp'; c.className = 'bg-panelbg border border-bordergold rounded-2xl p-4 text-xs space-y-2'; }
    const anchor = byId('rep-day'); if (anchor && anchor.nextSibling !== c) anchor.after(c);
    c.innerHTML = `<h3 class="text-sm font-black text-amber-300">⏳ صلاحية منتجات</h3>${L.map(x => `<div class="flex justify-between bg-darkbg rounded-xl px-3 py-2"><span class="text-white">${esc(x.p.name)} <span class="text-gray-400">(متاح ${stockOf(x.p.id)})</span></span><b class="${x.e.c}">${x.e.t}</b></div>`).join('')}`;
}
(function () { const ra = window.renderAll; window.renderAll = renderAll = function () { const r = ra.apply(this, arguments); try { pxAlerts(); } catch (e) { } return r; }; })();
