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
// بحث الكاشير: لما تكتب الباركود وتدوس Enter (أو السكانر يدوس لوحده) المنتج يتضاف
document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !e.target || e.target.id !== 'pos-search-input') return;
    if (pxAddByCode(e.target.value)) { e.target.value = ''; try { renderPOSCatalog(); } catch (x) { } e.preventDefault(); }
});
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
(function () { const ra = window.renderAll; window.renderAll = renderAll = function () { const r = ra.apply(this, arguments); try { pxAlerts(); pxScanBtn(); } catch (e) { } return r; }; })();
// زر الكاميرا للباركود (شغال في كروم أندرويد؛ لو الجهاز مش بيدعم الكاميرا استخدم سكانر أو اكتب الكود)
function pxScanBtn() {
    const i = byId('pos-search-input'); if (!i || byId('px-scan')) return; const b = document.createElement('button'); b.id = 'px-scan'; b.type = 'button'; b.title = 'مسح باركود بالكاميرا'; b.textContent = '▥'; b.className = 'shrink-0 px-3 rounded-xl border border-bordergold text-gold font-black text-lg'; b.onclick = pxScan;
    const w = i.parentElement; if (w && getComputedStyle(w).display !== 'flex') { w.style.display = 'flex'; w.style.gap = '8px'; } w.appendChild(b);
}
async function pxScan() {
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices) return showToast('الكاميرا مش بتدعم قراءة الباركود هنا. اكتب الكود أو استخدم سكانر', 'error');
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { return showToast('محتاج تسمح بالكاميرا', 'error'); }
    const d = document.createElement('div'); d.className = 'fixed inset-0 z-[170] bg-black/90 flex flex-col items-center justify-center gap-3 p-4'; d.innerHTML = '<video autoplay playsinline muted style="width:100%;max-width:420px;border-radius:16px"></video><div class="text-gray-300 text-sm">وجّه الكاميرا على الباركود</div><button class="px-6 py-2 rounded-xl border border-bordergold text-white">إلغاء</button>'; document.body.appendChild(d);
    const v = d.querySelector('video'); v.srcObject = stream; let on = true; const stop = () => { on = false; stream.getTracks().forEach(t => t.stop()); d.remove(); }; d.querySelector('button').onclick = stop;
    const det = new BarcodeDetector(); (async function loop() { while (on) { try { const r = await det.detect(v); if (r.length) { const c = r[0].rawValue; if (pxByCode(c)) { stop(); pxAddByCode(c); return; } else showToast('كود غير مسجل: ' + c, 'error'); await new Promise(z => setTimeout(z, 1500)); } } catch (e) { } await new Promise(z => setTimeout(z, 250)); } })();
}
