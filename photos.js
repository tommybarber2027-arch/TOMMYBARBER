// ===================== صور المصففين والخدمات والمنتجات + تقييم المصففين =====================
// الصورة بتتصغّر وتتحفظ جوه بيانات البرنامج (b.photo / item.photo / product.photo) فتتزامن مع كل الأجهزة والسحابة.
const phTmp = {};
function phCompress(file, S, cb) {
    if (!file) return; S = Math.min(S || 120, 120); const img = new Image(), fr = new FileReader();
    fr.onload = () => { img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = S; const m = Math.min(img.width, img.height), sx = (img.width - m) / 2, sy = Math.max(0, (img.height - m) * 0.15); c.getContext('2d').drawImage(img, sx, sy, m, m, 0, 0, S, S); cb(c.toDataURL('image/jpeg', 0.6)); }; img.onerror = () => showToast('الصورة دي مش مفهومة، جرّب غيرها', 'error'); img.src = fr.result; };
    fr.readAsDataURL(file);
}
const PH_COLORS = [['#d9b44a', '#3b2e08'], ['#7dd3fc', '#0c2a3a'], ['#86efac', '#0f2e1a'], ['#fda4af', '#3b0f1a'], ['#c4b5fd', '#221a3d'], ['#fdba74', '#3a1d08']];
// صورة تجريبية مرسومة (مش صورة شخص حقيقي): وجه بسيط بألوان مختلفة
function phDemoSvg(i, kind) {
    const [a, d] = PH_COLORS[i % PH_COLORS.length], skin = ['#e0ac82', '#c68642', '#f1c9a5', '#a9714b'][i % 4], hair = ['#1b1209', '#3b2412', '#0e0e0e', '#5a3a1c'][(i + 1) % 4];
    if (kind === 'item') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" fill="${d}"/><circle cx="80" cy="80" r="52" fill="${a}" opacity=".9"/><path d="M52 108 L108 52 M52 52 L108 108" stroke="${d}" stroke-width="10" stroke-linecap="round"/><circle cx="52" cy="108" r="12" fill="none" stroke="${d}" stroke-width="7"/><circle cx="108" cy="108" r="12" fill="none" stroke="${d}" stroke-width="7"/></svg>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" fill="${d}"/><circle cx="80" cy="150" r="58" fill="${a}"/><rect x="68" y="92" width="24" height="24" fill="${skin}"/><ellipse cx="80" cy="70" rx="30" ry="35" fill="${skin}"/><path d="M48 66 Q50 30 80 30 Q110 30 112 66 Q100 46 80 46 Q60 46 48 66Z" fill="${hair}"/><circle cx="69" cy="72" r="3" fill="#222"/><circle cx="91" cy="72" r="3" fill="#222"/><path d="M70 88 Q80 96 90 88" stroke="#7a3b2b" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M52 80 Q54 108 80 112 Q106 108 108 80 Q100 100 80 100 Q60 100 52 80Z" fill="${hair}" opacity=".85"/></svg>`;
}
function phDemoUrl(i, kind, cb) { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 120; c.getContext('2d').drawImage(img, 0, 0, 120, 120); cb(c.toDataURL('image/jpeg', 0.6)); }; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(phDemoSvg(i, kind)); }
// مربع الصورة في النماذج
function phBox(key, cur, kind) {
    phTmp[key] = undefined;
    return `<div class="flex items-center gap-3 pb-1"><label class="shrink-0 cursor-pointer" style="width:64px;height:64px;border-radius:14px;overflow:hidden;border:1px solid #5a4a22;background:#0d0b07;display:flex;align-items:center;justify-content:center;color:#888;font-size:10px;text-align:center"><span id="ph-prev-${key}" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center">${cur ? `<img src="${cur}" style="width:100%;height:100%;object-fit:cover">` : 'صورة'}</span><input type="file" accept="image/*" class="hidden" onchange="phPick('${key}',this.files[0])"></label>
      <div class="flex-1 space-y-1.5"><div class="text-gray-300 text-xs font-bold">الصورة (اختيارية)</div><div class="flex flex-wrap gap-2"><button type="button" onclick="phDemo('${key}','${kind}')" class="px-2.5 py-1 rounded-lg border border-bordergold text-gray-300 text-[11px]">صورة تجريبية</button><button type="button" onclick="phClear('${key}')" class="px-2.5 py-1 rounded-lg border border-red-900/60 text-red-300 text-[11px]">حذف</button></div></div></div>`;
}
// حفظ صورة فوراً + تأكيد المزامنة مع السحابة (عشان تظهر على باقي الأجهزة)
function phCommit(msg) {
    saveState(); try { bpSchedule(); } catch (e) { }
    if (typeof cloudSynced !== 'undefined' && cloudSynced) showToast((msg || 'تم الحفظ') + ' وبتتزامن مع باقي الأجهزة'); else showToast((msg || 'تم الحفظ') + ' على الجهاز ده. مش متزامن مع السحابة دلوقتي، افتح الربط الآمن وتأكد من النت', 'error');
}
function phSet(key, url) { phTmp[key] = url; const p = document.getElementById('ph-prev-' + key); if (p) p.innerHTML = url ? `<img src="${url}" style="width:100%;height:100%;object-fit:cover">` : 'صورة'; }
function phPick(key, f) { phCompress(f, 160, u => phSet(key, u)); }
function phDemo(key, kind) { phDemoUrl(Math.floor(Math.random() * 20), kind, u => phSet(key, u)); }
function phClear(key) { phSet(key, ''); }
const phImg = (o, s, kind) => { s = s || 40; const u = o && o.photo; return u ? `<img src="${u}" style="width:${s}px;height:${s}px;border-radius:${kind === 'item' ? '10px' : '12px'};object-fit:cover;flex:0 0 auto">` : ''; };
// تقييم المصفف من الفواتير
function phRate(bid) { const r = appState.invoices.filter(i => !i.deleted && i.barberId === bid && Number(i.rating) > 0).map(i => Number(i.rating)).concat((appState.ratings || []).filter(x => x.ok && x.barberId === bid).map(x => Number(x.stars))); const n = r.length; return { n, avg: n ? r.reduce((s, v) => s + v, 0) / n : 0 }; }
const phStars = a => a ? '★'.repeat(Math.round(a)) + '☆'.repeat(5 - Math.round(a)) : '';
function phRateDlg(id) {
    const inv = appState.invoices.find(i => i.id === id); if (!inv) return;
    askBox('تقييم الزيارة - فاتورة ' + id, `<p class="text-gray-300 text-xs mb-2">المصفف: <b class="text-white">${esc(inv.barberName)}</b></p><div id="rt-s" class="flex justify-center gap-2" style="font-size:34px;direction:ltr">${[1, 2, 3, 4, 5].map(n => `<span data-n="${n}" style="cursor:pointer;color:${n <= (inv.rating || 0) ? '#d9b44a' : '#555'}" onclick="phPickStar(${n})">★</span>`).join('')}</div><input type="hidden" id="rt-v" value="${inv.rating || 0}"><p class="text-gray-500 text-xs text-center mt-2">اسأل العميل أو خد رأيه وسجّل النجوم. المتوسط بيظهر لكل مصفف شعر وفي صفحة الحجز.</p>`, () => {
        const v = Number(document.getElementById('rt-v').value); if (!(v >= 1 && v <= 5)) { showToast('اختار عدد النجوم', 'error'); return false; }
        inv.rating = v; saveState(); try { renderAll(); } catch (e) { } showToast('تم حفظ التقييم'); try { bpSchedule(); } catch (e) { }
    }, 'حفظ');
}
function phPickStar(n) { document.getElementById('rt-v').value = n; document.querySelectorAll('#rt-s span').forEach(s => s.style.color = Number(s.dataset.n) <= n ? '#d9b44a' : '#555'); }
// تجريبي: صور لكل المصففين والخدمات اللي من غير صور
function phDemoAll() {
    let i = 0, jobs = [];
    appState.barbers.filter(b => !b.photo).forEach(b => jobs.push([b, 'b'])); appState.catalog.filter(c => !c.photo).forEach(c => jobs.push([c, 'item']));
    if (!jobs.length) { showToast('كله عنده صور'); return; }
    let left = jobs.length; jobs.forEach(([o, k]) => phDemoUrl(i++, k === 'b' ? 'b' : 'item', u => { o.photo = u; if (!--left) { saveState(); try { renderAll(); } catch (e) { } try { renderBookingSettings(); bpSchedule(); } catch (e) { } showToast('تمت إضافة صور تجريبية'); } }));
}
(function () {
    // نماذج المصفف والخدمة: نحط مربع الصورة فوق النموذج
    const injectTop = (formSel, key, cur, kind) => { const f = document.querySelector(formSel); if (!f) return; let h = f.querySelector('.ph-slot'); if (!h) { h = document.createElement('div'); h.className = 'ph-slot'; f.insertBefore(h, f.firstChild); } h.innerHTML = phBox(key, cur, kind); };
    const ob = window.openBarberModal; if (typeof ob === 'function') window.openBarberModal = openBarberModal = function (id) { const r = ob.apply(this, arguments); const b = id ? appState.barbers.find(x => x.id === id) : null; injectTop('#barber-modal form', 'barber', b && b.photo, 'b'); return r; };
    const oi = window.openItemModal; if (typeof oi === 'function') window.openItemModal = openItemModal = function (cat, id) { const r = oi.apply(this, arguments); const it = id ? appState.catalog.find(x => x.id === id) : null; injectTop('#item-modal form', 'item', it && it.photo, 'item'); const f = document.querySelector('#item-modal form'); if (f && !document.getElementById('edit-item-en')) { const nm = document.getElementById('edit-item-name'); nm.parentElement.insertAdjacentHTML('afterend', `<div><label class="block text-gray-400 mb-1">الاسم بالإنجليزي (لصفحة الحجز - اختياري)</label><input type="text" id="edit-item-en" dir="ltr" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white"></div>`); } const en = document.getElementById('edit-item-en'); if (en) en.value = (it && it.nameEn) || ''; return r; };
    const sb = window.saveBarber; if (typeof sb === 'function') window.saveBarber = saveBarber = function (e) { const id = document.getElementById('edit-barber-id').value, n0 = appState.barbers.length; const r = sb.apply(this, arguments); try { if (phTmp.barber !== undefined) { const b = id ? appState.barbers.find(x => x.id === id) : (appState.barbers.length > n0 ? appState.barbers[appState.barbers.length - 1] : null); if (b) { b.photo = phTmp.barber; phCommit('تم حفظ صورة المصفف'); renderAll(); try { bpSchedule(); } catch (x) { } } } } catch (x) { console.error(x); } phTmp.barber = undefined; return r; };
    const sc = window.saveCatalogItem; if (typeof sc === 'function') window.saveCatalogItem = saveCatalogItem = function (e) { const id = document.getElementById('edit-item-id').value, n0 = appState.catalog.length, enV = (document.getElementById('edit-item-en') || {}).value || ''; const r = sc.apply(this, arguments); try { const t0 = id ? appState.catalog.find(x => x.id === id) : (appState.catalog.length > n0 ? appState.catalog[appState.catalog.length - 1] : null); if (t0) { t0.nameEn = enV.trim(); saveState(); } if (phTmp.item !== undefined) { const b = id ? appState.catalog.find(x => x.id === id) : (appState.catalog.length > n0 ? appState.catalog[appState.catalog.length - 1] : null); if (b) { b.photo = phTmp.item; saveState(); renderAll(); try { bpSchedule(); } catch (x) { } } } } catch (x) { console.error(x); } phTmp.item = undefined; return r; };
    // جدول الفواتير: زرار تقييم
    const ri = window.renderInvoicesTable; if (typeof ri === 'function') window.renderInvoicesTable = renderInvoicesTable = function () { const r = ri.apply(this, arguments); try { document.querySelectorAll('#invoices-table-body tr').forEach(tr => { const id = Number(tr.firstElementChild && tr.firstElementChild.textContent); const inv = appState.invoices.find(i => i.id === id); if (!inv || inv.deleted || inv.barberId === '' || inv.barberId === 'SHOP') return; const last = tr.lastElementChild; if (last && !last.querySelector('.ph-rate')) last.insertAdjacentHTML('afterbegin', `<button onclick="phRateDlg(${id})" class="ph-rate px-2.5 py-1 rounded-lg border border-bordergold ${inv.rating ? 'text-gold' : 'text-gray-300'} font-bold">${inv.rating ? '★' + inv.rating : 'تقييم'}</button> `); }); } catch (e) { } return r; };
    // الكاشير: صورة المصفف + تقييمه، وصورة الخدمة/المنتج
    const rp = window.renderPOS; if (typeof rp === 'function') window.renderPOS = renderPOS = function () {
        const r = rp.apply(this, arguments);
        try {
            const g = document.getElementById('pos-barbers-grid'); if (g) [...g.querySelectorAll('button[onclick^="selectBarber"]')].forEach(btn => { const id = (btn.getAttribute('onclick').match(/'([^']+)'/) || [])[1], b = appState.barbers.find(x => x.id === id); const circ = btn.querySelector('div.rounded-full'); if (!b && circ && id === SHOP) { circ.style.cssText = 'padding:5px;overflow:hidden;width:54px;height:54px;border-radius:14px;background:#111'; circ.innerHTML = `<img src="${appState.shopPhoto || 'logo-gold.webp'}" style="width:100%;height:100%;object-fit:contain">`; return; } if (!b || !circ) return; if (b.photo) { circ.style.cssText = 'padding:0;overflow:hidden;width:54px;height:54px;border-radius:14px'; circ.innerHTML = `<img src="${b.photo}" style="width:100%;height:100%;object-fit:cover">`; } const rt = phRate(id); if (rt.n) btn.insertAdjacentHTML('beforeend', `<span class="text-[10px] text-gold">★ ${rt.avg.toFixed(1)} (${rt.n})</span>`); });
            const it = document.getElementById('pos-items-grid'); if (it) [...it.querySelectorAll('button[onclick^="addServiceToDraft"]')].forEach(btn => { const id = (btn.getAttribute('onclick').match(/'([^']+)'/) || [])[1], o = appState.catalog.find(x => x.id === id) || (typeof prodById === 'function' ? prodById(id) : null); const circ = btn.querySelector('div.rounded-full'); if (o && o.photo && circ) { circ.style.cssText = 'padding:0;overflow:hidden;width:56px;height:56px;border-radius:12px'; circ.innerHTML = `<img src="${o.photo}" style="width:100%;height:100%;object-fit:cover">`; } });
        } catch (e) { console.error(e); } return r;
    };
    const rc = window.renderPOSCatalog; if (typeof rc === 'function') window.renderPOSCatalog = renderPOSCatalog = function () { const r = rc.apply(this, arguments); try { const it = document.getElementById('pos-items-grid'); if (it) [...it.querySelectorAll('button[onclick^="addServiceToDraft"]')].forEach(btn => { const id = (btn.getAttribute('onclick').match(/'([^']+)'/) || [])[1], o = appState.catalog.find(x => x.id === id) || (typeof prodById === 'function' ? prodById(id) : null); const circ = btn.querySelector('div.rounded-full'); if (o && o.photo && circ) { circ.style.cssText = 'padding:0;overflow:hidden;width:56px;height:56px;border-radius:12px'; circ.innerHTML = `<img src="${o.photo}" style="width:100%;height:100%;object-fit:cover">`; } }); } catch (e) { } return r; };
    // قايمة المصففين والخدمات في الإدارة
    const rb = window.renderBarbersManage; if (typeof rb === 'function') window.renderBarbersManage = renderBarbersManage = function () { const r = rb.apply(this, arguments); try { document.querySelectorAll('#barbers-manage-grid > div').forEach((card, i) => { }); const names = [...document.querySelectorAll('#barbers-manage-grid h3')]; names.forEach(h => { const nm = h.childNodes[0] && h.childNodes[0].textContent.trim(), b = appState.barbers.find(x => x.name === nm), circ = h.closest('.flex.items-center.gap-3') && h.closest('.flex.items-center.gap-3').querySelector('div.rounded-full'); if (b && circ && b.photo) { circ.style.cssText = 'padding:0;overflow:hidden;width:52px;height:52px;border-radius:14px'; circ.innerHTML = `<img src="${b.photo}" style="width:100%;height:100%;object-fit:cover">`; } const rt = b ? phRate(b.id) : { n: 0 }; if (rt.n) h.insertAdjacentHTML('afterend', `<div class="text-[11px] text-gold">★ ${rt.avg.toFixed(1)} • ${rt.n} تقييم</div>`); }); } catch (e) { } return r; };
    const rm = window.renderCatalogManagement; if (typeof rm === 'function') window.renderCatalogManagement = renderCatalogManagement = function () { const r = rm.apply(this, arguments); try { document.querySelectorAll('#catalog-manage-list .py-2\\.5').forEach(row => { const m = (row.querySelector('button[onclick^="openItemModal"]').getAttribute('onclick').match(/'([^']+)'\s*,\s*'([^']+)'/)) || []; const it = appState.catalog.find(x => x.id === m[2]); if (it && it.photo) row.querySelector('span.font-bold').insertAdjacentHTML('afterbegin', phImg(it, 34, 'item').replace('<img ', '<img class="inline-block align-middle" ').replace('flex:0 0 auto', 'margin-left:8px')); }); } catch (e) { } return r; };
})();

// تصغير الصور القديمة مرة واحدة (120px وجودة 60%): بيخفف ملف الصالون على السحابة وكل الأجهزة
(function () {
    const MAXLEN = 7000, S = 120;
    const shrink = src => new Promise(res => { const img = new Image(); img.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = S; const m = Math.min(img.width, img.height), sx = (img.width - m) / 2, sy = (img.height - m) / 2; c.getContext('2d').drawImage(img, sx, sy, m, m, 0, 0, S, S); const out = c.toDataURL('image/jpeg', 0.6); res(out.length < src.length ? out : null); } catch (e) { res(null); } }; img.onerror = () => res(null); img.src = src; });
    async function run() {
        const items = [].concat(appState.barbers || [], appState.catalog || [], appState.products || []).filter(o => o && typeof o.photo === 'string' && o.photo.startsWith('data:image') && o.photo.length > MAXLEN);
        if (!items.length) return; let before = 0, after = 0, n = 0;
        for (const o of items) { const r = await shrink(o.photo); if (r) { before += o.photo.length; after += r.length; o.photo = r; n++; } }
        if (n) { saveState(); try { renderAll(); } catch (e) { } try { console.log('photos shrunk', n, before, '->', after); } catch (e) { } }
    }
    window.phShrinkAll = run;
    let tries = 0; const iv = setInterval(() => { tries++; try { if (tries > 120) return clearInterval(iv); if (currentUser && cloudSynced && !startedVirgin && !gateOn) { clearInterval(iv); setTimeout(run, 3000); } } catch (e) { } }, 2000);
})();
