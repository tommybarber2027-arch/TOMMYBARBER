// ===================== متجر المنتجات العام (صفحة shop.html) — نشر المنتجات + استقبال طلبات الشراء =====================
// appState.shop = {enabled, products:{id:{show:true}}}
let shTimer = null, shLast = '', shListening = false;
function shUid() { try { const u = firebase.auth().currentUser; return (u && u.uid) || null; } catch (e) { return null; } }
function shSid() { return shUid() || ''; }
function shCfg() { const c = appState.shop = appState.shop || { enabled: false, products: {} }; c.products = c.products || {}; return c; }
function shP(id) { const c = shCfg(); return c.products[id] = c.products[id] || { show: true }; }
function shLink() { const s = shSid(); return s ? (location.origin + location.pathname.replace(/[^/]*$/, '') + 'shop.html?s=' + s) : ''; }
function shPubPath() { const s = shSid(); return s ? 'shop_public_s/' + s : ''; }
function shReqPath() { const s = shSid(); return s ? 'shop_requests_s/' + s : ''; }
function shBuild() {
    const si = appState.salonInfo || {};
    const products = (typeof prodActive === 'function' ? prodActive() : (appState.products || [])).filter(p => shP(p.id).show !== false).map(p => ({ id: p.id, name: p.name, price: Number(p.price) || 0, photo: p.photo || '', inStock: (typeof stockOf === 'function' ? stockOf(p.id) : 1) > 0 }));
    return { enabled: !!shCfg().enabled, salon: { name: si.name || 'صالوني', phone: (typeof invPhone === 'function' ? invPhone() : si.phone) || '' }, products: products };
}
function shSchedule() { clearTimeout(shTimer); shTimer = setTimeout(shPublish, 1500); }
function shPublish(force) {
    if (!db || !cloudSynced) return; const p = shPubPath(); if (!p) return;
    const o = shBuild(), j = JSON.stringify(o); if (!force && j === shLast) return;
    o.updatedAt = Date.now();
    db.ref(p).set(o).then(() => { shLast = j; }).catch(() => { });
}
function shListen() {
    if (!db || shListening) return; const p = shReqPath(); if (!p) return; shListening = true;
    db.ref(p).on('value', snap => shImport(snap.val() || {}), () => { });
}
const shClean = (s, n) => String(s || '').replace(/[<>"'`&\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
function shImport(all) {
    appState.shOrders = appState.shOrders || []; appState.shSeen = appState.shSeen || []; let added = 0;
    Object.keys(all).forEach(k => {
        if (appState.shSeen.includes(k)) return; const r = all[k] || {};
        if (!r.name || !r.phone || !Array.isArray(r.items) && typeof r.items !== 'object') return;
        const items = (Array.isArray(r.items) ? r.items : Object.values(r.items || {})).map(x => ({ id: String(x.id || '').slice(0, 40), name: shClean(x.name, 60), price: Number(x.price) || 0, qty: Math.max(1, Number(x.qty) || 1) }));
        appState.shOrders.unshift({ id: 'sh' + k, name: shClean(r.name, 60), phone: String(r.phone || '').replace(/\D/g, '').slice(0, 15), items: items, total: Number(r.total) || items.reduce((t, x) => t + x.price * x.qty, 0), note: shClean(r.note || '', 200), status: 'جديد', at: Number(r.createdAt) || Date.now() });
        appState.shSeen.push(k); added++;
    });
    if (appState.shSeen.length > 800) appState.shSeen = appState.shSeen.slice(-500);
    if (added) { saveState(); showToast(added === 1 ? 'وصلك طلب شراء جديد من صفحة المنتجات' : `وصلك ${added} طلبات شراء جديدة`); try { renderProducts(); } catch (e) { } }
    try { shBadge(); } catch (e) { }
}
function shBadge() {
    const n = (appState.shOrders || []).filter(x => x.status === 'جديد').length, t = document.getElementById('tab-catalog');
    if (t && !t.querySelector('svg')) t.textContent = 'الخدمات والأسعار' + (n ? ` (${n})` : '');
}
function shOrderDone(id) { const o = (appState.shOrders || []).find(x => x.id === id); if (!o) return; o.status = 'تم'; saveState(); try { renderProducts(); } catch (e) { } }
function shOrderDel(id) { appState.shOrders = (appState.shOrders || []).filter(x => x.id !== id); saveState(); try { renderProducts(); } catch (e) { } }
function shSet(k, v) { shCfg()[k] = v; saveState(); shSchedule(); }
function shSetP(id, show) { shP(id).show = !!show; saveState(); shSchedule(); try { renderProducts(); } catch (e) { } }
function shCopy() {
    const l = shLink(); if (!l) { showToast('لازم تكون داخل بحساب صالون متزامن مع السحابة', 'error'); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => showToast('تم نسخ رابط المتجر'), () => askBox('رابط متجر المنتجات', `<input dir="ltr" readonly value="${esc(l)}" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-gold" onclick="this.select()">`, () => { }, 'تمام'));
}
function shQrShow() {
    const l = shLink(), box = document.getElementById('sh-qr'); if (!box) return;
    if (!l) { box.textContent = ''; return; }
    const c = (typeof qrCanvas === 'function') ? qrCanvas(l, 640) : null; if (!c) { box.textContent = ''; return; }
    c.style.cssText = 'width:130px;height:130px;border-radius:12px;background:#fff'; box.innerHTML = ''; box.appendChild(c);
}
function shRenderSection() {
    const root = document.getElementById('prod-root'); if (!root) return;
    let box = document.getElementById('sh-root');
    const c = shCfg(), list = (appState.products || []).slice().sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    const orders = (appState.shOrders || []).slice(0, 30);
    const link = shLink();
    const html = `
      <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs">
        <div class="flex items-center justify-between"><h3 class="text-sm font-black text-gold">متجر المنتجات للعميل (طلب شراء أونلاين)</h3><label class="flex items-center gap-2 text-white font-bold"><input type="checkbox" ${c.enabled ? 'checked' : ''} onchange="shSet('enabled',this.checked)" style="width:20px;height:20px;accent-color:#d4af37"> مفعّل</label></div>
        <p class="text-gray-400 leading-relaxed">العميل بيفتح الرابط، يختار المنتجات اللي عايزها ويبعت طلب، والطلب بيوصلك هنا تحته (تقدر تتصل بيه وتأكد وبعدين تعمله فاتورة عادي من الكاشير).</p>
        <div class="flex gap-2 items-center"><input dir="ltr" readonly value="${esc(link)}" onclick="this.select()" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-gold text-xs"><button onclick="shCopy()" class="px-4 py-2 bg-gold text-black font-black rounded-xl text-xs shrink-0">نسخ</button></div>
        <div id="sh-qr" class="text-gray-400"></div>
        <div class="border-t border-bordergold/40 pt-2"><div class="text-gray-300 font-bold mb-1">المنتجات اللي تظهر للعميل</div>${list.map(p => `<label class="flex items-center justify-between gap-2 py-1"><span class="text-gray-200">${esc(p.name)}</span><input type="checkbox" ${shP(p.id).show !== false ? 'checked' : ''} onchange="shSetP('${p.id}',this.checked)" class="accent-gold" style="width:18px;height:18px"></label>`).join('') || '<p class="text-gray-500">لا توجد منتجات بعد.</p>'}</div>
      </div>
      ${orders.length ? `<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-2 text-xs"><h3 class="text-sm font-black text-white">طلبات الشراء من المتجر</h3>${orders.map(o => `<div class="border-t border-bordergold/40 pt-2 space-y-1 ${o.status === 'تم' ? 'opacity-50' : ''}"><div class="flex justify-between"><b class="text-white">${esc(o.name)}</b><span class="text-gold font-black">${o.total} ج.م</span></div><div class="text-gray-400" dir="ltr">${esc(o.phone)}</div><div class="text-gray-300">${o.items.map(x => esc(x.name) + ' ×' + x.qty).join(' • ')}</div>${o.note ? `<div class="text-gray-500">${esc(o.note)}</div>` : ''}${o.status !== 'تم' ? `<div class="flex gap-2 pt-1"><button onclick="shOrderDone('${o.id}')" class="flex-1 py-1.5 rounded-lg bg-emerald-950/60 text-emerald-300 font-black">تم البيع</button><button onclick="shOrderDel('${o.id}')" class="px-3 py-1.5 rounded-lg border border-red-900/60 text-red-300 font-black">حذف</button></div>` : '<div class="text-emerald-400 font-bold">تم ✓</div>'}</div>`).join('')}</div>` : ''}
    `;
    if (!box) { box = document.createElement('div'); box.id = 'sh-root'; root.parentElement.insertBefore(box, root.nextSibling); }
    box.className = 'space-y-3 mt-4' + (root.classList.contains('hidden') ? ' hidden' : '');
    box.innerHTML = html;
    try { shQrShow(); } catch (e) { }
}
(function () {
    const r = window.renderProducts; if (typeof r !== 'function') return;
    window.renderProducts = renderProducts = function () { const out = r.apply(this, arguments); try { shRenderSection(); } catch (e) { } return out; };
})();
(function () {
    const r = window.catShow; if (typeof r !== 'function') return;
    window.catShow = catShow = function (t) { const out = r.apply(this, arguments); try { shRenderSection(); } catch (e) { } return out; };
})();
