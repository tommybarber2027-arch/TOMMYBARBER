// ===== المنتجات والمخزون + عمولة المصفف على المنتجات + ملخص اليوم + تقرير المنتجات =====
// المخزون بيتحسب دايماً: (اللي اتشرى + التسويات) - (اللي اتباع في الفواتير غير الملغية) فمفيش أي فرق لو الفاتورة اتعدلت أو اتحذفت.
const PROD_CAT = 'cat_products';
function ensureProducts() {
    appState.products = appState.products || []; appState.stockIn = appState.stockIn || [];
    if (appState.prodCommPct === undefined) appState.prodCommPct = 10;
    if (!appState.categories.some(c => c.id === PROD_CAT)) appState.categories.push({ id: PROD_CAT, name: 'المنتجات', icon: 'fa-bottle-droplet' });
}
const prodById = id => (appState.products || []).find(p => p.id === id);
function stockSold(id) { let q = 0; (appState.invoices || []).forEach(i => { if (!i.deleted) (i.items || []).forEach(it => { if (it.kind === 'product' && it.itemId === id) q += Number(it.qty || 0); }); }); return q; }
function stockOf(id) { return (appState.stockIn || []).filter(s => s.itemId === id).reduce((t, s) => t + Number(s.qty || 0), 0) - stockSold(id); }
function stockAvail(id) { let back = 0; if (typeof editingInvoiceId !== 'undefined' && editingInvoiceId) { const inv = appState.invoices.find(i => i.id === editingInvoiceId); if (inv) (inv.items || []).forEach(it => { if (it.kind === 'product' && it.itemId === id) back += Number(it.qty || 0); }); } return stockOf(id) + back; }
const prodActive = () => (typeof featOff === 'function' && featOff('products')) ? [] : (appState.products || []).filter(p => !p.hidden);
const prodPct = p => (p && p.commPct !== undefined && p.commPct !== '' && p.commPct !== null) ? Number(p.commPct) : Number(appState.prodCommPct || 0);
// ---------- شاشة المنتجات ----------
function renderProducts() {
    const root = document.getElementById('prod-root'); if (!root) return;
    ensureProducts();
    const card = 'bg-panelbg border border-bordergold rounded-2xl p-4 space-y-2 text-xs', inp = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white';
    const list = appState.products.slice().sort((a, b) => (a.hidden ? 1 : 0) - (b.hidden ? 1 : 0) || a.name.localeCompare(b.name, 'ar'));
    const mv = appState.stockIn.slice().sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 15);
    root.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2"><h2 class="text-sm font-black text-gold">المنتجات والمخزون</h2><button onclick="prodDlg()" class="px-4 py-2 rounded-xl bg-gold text-black text-xs font-black">+ منتج جديد</button></div>
    <div class="${card}"><div class="flex items-center justify-between gap-3"><span class="text-gray-300">نسبة المصفف من بيع المنتج (الافتراضية)</span><div class="flex items-center gap-1 w-24"><input id="prod-pct" type="number" min="0" max="100" value="${appState.prodCommPct}" onchange="prodSavePct(this.value)" class="${inp} text-center"><b class="text-gold">%</b></div></div></div>
    ${list.map(p => { const st = stockOf(p.id), low = st <= Number(p.minStock || 0); return `<div class="${card} ${p.hidden ? 'opacity-50' : ''}"><div class="flex items-center justify-between gap-2"><b class="text-white text-sm flex items-center gap-2">${phImg(p, 34, 'item')}${esc(p.name)}${p.hidden ? ' <span class="text-amber-300 text-[10px]">(مخفي)</span>' : ''}</b><b class="${st <= 0 ? 'text-red-400' : low ? 'text-amber-300' : 'text-emerald-400'} text-lg">${st}${st <= 0 ? ' • خلص' : low ? ' • قرّب يخلص' : ''}</b></div>
      <div class="flex flex-wrap gap-x-4 gap-y-1 text-gray-400"><span>بيع: <b class="text-gold">${fmt(p.price)}</b></span><span>شراء: <b class="text-gray-200">${fmt(p.cost)}</b></span><span>ربح القطعة: <b class="text-emerald-300">${fmt(Number(p.price) - Number(p.cost || 0))}</b></span><span>نسبة المصفف: <b class="text-gray-200">${prodPct(p)}%</b></span></div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding-top:4px"><button onclick="prodBuyDlg('${p.id}')" class="py-2 rounded-xl bg-darkbg border border-gold text-gold font-bold">شراء</button><button onclick="prodCountDlg('${p.id}')" class="py-2 rounded-xl bg-darkbg border border-bordergold text-gray-200 font-bold">جرد</button><button onclick="prodDlg('${p.id}')" class="py-2 rounded-xl bg-darkbg border border-bordergold text-gray-200 font-bold">تعديل</button><button onclick="prodHide('${p.id}')" class="py-2 rounded-xl bg-darkbg border border-amber-700/60 text-amber-300 font-bold">${p.hidden ? 'إظهار' : 'إخفاء'}</button></div></div>`; }).join('') || `<div class="${card} text-center text-gray-400">لسه مفيش منتجات. اضغط "+ منتج جديد".</div>`}
    <div class="${card}"><h3 class="text-sm font-black text-gold">آخر حركات المخزون</h3>${mv.map(s => { const p = prodById(s.itemId); return `<div class="flex justify-between border-t border-bordergold/40 pt-1.5"><span class="text-gray-300">${esc(p ? p.name : '؟')} <span class="text-gray-500">${esc(s.note || '')} • ${esc(String(s.at).slice(0, 10))}</span></span><b class="${s.qty < 0 ? 'text-red-300' : 'text-emerald-300'}">${s.qty > 0 ? '+' : ''}${s.qty}</b></div>`; }).join('') || '<p class="text-gray-500">مفيش حركات.</p>'}</div>`;
}
function prodSavePct(v) { v = Number(v); if (!(v >= 0 && v <= 100)) { showToast('النسبة من 0 لـ 100', 'error'); renderProducts(); return; } appState.prodCommPct = v; saveState(); renderProducts(); }
function prodHide(id) { const p = prodById(id); if (!p) return; p.hidden = !p.hidden; saveState(); renderAll(); }
function prodDlg(id) {
    ensureProducts(); const p = id ? prodById(id) : null, i = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white', l = 'block text-gray-400 text-xs mb-1';
    askBox(p ? 'تعديل منتج' : 'منتج جديد', `${phBox('prod', p && p.photo, 'item')}<div><label class="${l}">اسم المنتج</label><input id="pd-n" class="${i}" value="${p ? esc(p.name) : ''}"></div>
    <div class="grid grid-cols-2 gap-2"><div><label class="${l}">سعر البيع</label><input id="pd-p" type="number" min="0" class="${i}" value="${p ? p.price : ''}"></div><div><label class="${l}">سعر الشراء</label><input id="pd-c" type="number" min="0" class="${i}" value="${p ? (p.cost || 0) : ''}"></div></div>
    <div class="grid grid-cols-2 gap-2"><div><label class="${l}">تنبيه لما يقل عن</label><input id="pd-m" type="number" min="0" class="${i}" value="${p ? (p.minStock || 0) : 2}"></div><div><label class="${l}">نسبة المصفف % (فاضي = الافتراضية)</label><input id="pd-k" type="number" min="0" max="100" class="${i}" value="${p && p.commPct !== undefined && p.commPct !== '' ? p.commPct : ''}"></div></div>
    <div class="grid grid-cols-2 gap-2"><div><label class="${l}">الباركود / كود المنتج</label><input id="pd-bc" class="${i}" inputmode="numeric" placeholder="اكتبه أو اسكانر" value="${p ? esc(p.barcode || '') : ''}"></div><div><label class="${l}">تاريخ الصلاحية</label><input id="pd-ex" type="date" class="${i}" value="${p ? (p.expiry || '') : ''}"></div></div>
    ${p ? '' : `<div><label class="${l}">الكمية الموجودة دلوقتي</label><input id="pd-q" type="number" min="0" class="${i}" value="0"></div>`}`, d => {
        const name = d.querySelector('#pd-n').value.trim(), price = Number(d.querySelector('#pd-p').value), cost = Number(d.querySelector('#pd-c').value || 0), min = Number(d.querySelector('#pd-m').value || 0), kv = d.querySelector('#pd-k').value;
        if (!name || !(price > 0)) { showToast('اكتب الاسم وسعر البيع', 'error'); return false; }
        if (kv !== '' && !(Number(kv) >= 0 && Number(kv) <= 100)) { showToast('نسبة المصفف من 0 لـ 100', 'error'); return false; }
        const commPct = kv === '' ? '' : Number(kv), barcode = d.querySelector('#pd-bc').value.trim(), expiry = d.querySelector('#pd-ex').value;
        if (barcode && appState.products.some(x => x.barcode === barcode && (!p || x.id !== p.id))) { showToast('الباركود ده مسجل لمنتج تاني', 'error'); return false; }
        let tgt = p; if (p) Object.assign(p, { name, price, cost, minStock: min, commPct, barcode, expiry });
        else { const np = { id: 'prd-' + Date.now().toString(36), name, price, cost, minStock: min, commPct, barcode, expiry, icon: 'fa-bottle-droplet' }; appState.products.push(np); tgt = np; const q = Number(d.querySelector('#pd-q').value || 0); if (q > 0) appState.stockIn.push({ id: 'si' + Date.now().toString(36), itemId: np.id, qty: q, cost, at: new Date().toISOString(), note: 'رصيد افتتاحي' }); }
        if (tgt && phTmp.prod !== undefined) tgt.photo = phTmp.prod; phTmp.prod = undefined; logAudit((p ? 'تعديل منتج: ' : 'إضافة منتج: ') + name); saveState(); renderAll();
    }, 'حفظ');
}
function prodBuyDlg(id) {
    const p = prodById(id); if (!p) return; const i = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white', l = 'block text-gray-400 text-xs mb-1';
    askBox('شراء: ' + esc(p.name), `<p class="text-gray-300 text-xs">المتاح دلوقتي: <b class="text-gold">${stockOf(id)}</b></p><div class="grid grid-cols-2 gap-2"><div><label class="${l}">الكمية</label><input id="pb-q" type="number" min="1" class="${i}"></div><div><label class="${l}">سعر القطعة</label><input id="pb-c" type="number" min="0" class="${i}" value="${p.cost || ''}"></div></div>
    <div><label class="${l}">تاريخ صلاحية الدفعة دي (اختياري)</label><input id="pb-e" type="date" class="${i}"></div>
    <div><label class="${l}">تُدفع من</label><select id="pb-s" class="${i}"><option value="vault">الخزنة</option><option value="drawer">الدرج</option><option value="none">من غير تسجيل مصروف</option></select></div>`, d => {
        const q = Math.floor(Number(d.querySelector('#pb-q').value)), c = Number(d.querySelector('#pb-c').value || 0), src = d.querySelector('#pb-s').value;
        if (!(q > 0)) { showToast('اكتب الكمية', 'error'); return false; }
        const go = () => {
            appState.stockIn.push({ id: 'si' + Date.now().toString(36), itemId: id, qty: q, cost: c, at: new Date().toISOString(), note: 'شراء' }); p.cost = c || p.cost; { const ev = d.querySelector('#pb-e') ? d.querySelector('#pb-e').value : ''; if (ev) p.expiry = (p.expiry && p.expiry > getTodayISO() && p.expiry < ev && stockOf(id) - q > 0) ? p.expiry : ev; }
            if (src !== 'none' && c * q > 0) { appState.finExpenses = appState.finExpenses || []; appState.finExpenses.unshift({ id: finId(), date: getTodayISO(), item: 'شراء منتج: ' + p.name + ' × ' + q, amount: c * q, note: '', src, shiftId: src === 'drawer' ? ensureShift().id : '', at: new Date().toISOString() }); }
            logAudit(`شراء ${q} من ${p.name}`); saveState(); renderAll(); showToast('تم تسجيل الشراء');
        };
        if (src !== 'none' && c * q > 0) dwCheckDrawer(src, c * q, go); else go();
    }, 'سجّل الشراء');
}
function prodCountDlg(id) {
    const p = prodById(id); if (!p) return; const i = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white';
    askBox('جرد: ' + esc(p.name), `<p class="text-gray-300 text-xs">المفروض موجود: <b class="text-gold">${stockOf(id)}</b>. اكتب العدد الفعلي وهنسوّي الفرق.</p><input id="pc-q" type="number" min="0" class="${i}" placeholder="العدد الفعلي"><input id="pc-n" class="${i}" placeholder="السبب (اختياري: تالف، هدية...)">`, d => {
        const v = d.querySelector('#pc-q').value; if (v === '') { showToast('اكتب العدد', 'error'); return false; }
        const diff = Math.floor(Number(v)) - stockOf(id); if (diff === 0) return;
        appState.stockIn.push({ id: 'si' + Date.now().toString(36), itemId: id, qty: diff, cost: 0, at: new Date().toISOString(), note: 'جرد' + (d.querySelector('#pc-n').value.trim() ? ': ' + d.querySelector('#pc-n').value.trim() : '') });
        logAudit(`جرد ${p.name}: ${diff > 0 ? '+' : ''}${diff}`); saveState(); renderAll();
    }, 'سوّي الفرق');
}
// ---------- ملخص اليوم + تقرير المنتجات (في التقارير) ----------
function renderDaySummary() {
    const v = document.getElementById('view-reports'); if (!v) return;
    let box = document.getElementById('rep-day'); if (!box) { box = document.createElement('div'); box.id = 'rep-day'; v.insertBefore(box, v.firstChild); }
    if (v.firstChild !== box) v.insertBefore(box, v.firstChild);
    const today = localISO(new Date(Date.now() - BIZ_SHIFT)), invs = appState.invoices.filter(i => !i.deleted && i.date === today);
    const sales = invs.reduce((s, i) => s + Number(i.total || 0), 0), disc = invs.reduce((s, i) => s + Number(i.discount || 0), 0);
    const pay = { cash: 0, instapay: 0, vodafone: 0, card: 0 }; invs.forEach(i => { const m = pmNorm(i.paymentMethod); pay[m] += Number(i.total || 0) - Number(i.prepaid || 0); });
    const dep = collectedDeposits(d => d === today); PM_KEYS.forEach(m => { pay[m] += dep[m] || 0; });
    const prepaidIn = invs.reduce((t, i) => t + Number(i.prepaid || 0), 0), collected = pay.cash + pay.instapay + pay.vodafone + pay.card;
    let pSales = 0, pQty = 0, pProfit = 0, comm = 0; invs.forEach(inv => (inv.items || []).forEach(it => { if (it.kind === 'product') { const t = it.price * it.qty * invFactor(inv); pSales += t; pQty += it.qty; pProfit += t - Number(it.cost || 0) * it.qty; } }));
    const exp = (appState.finExpenses || []).filter(e => e.date === today && !e.draw).reduce((s, e) => s + Number(e.amount || 0), 0), adv = (appState.finAdv || []).filter(a => a.date === today).reduce((s, a) => s + Number(a.amount || 0), 0);
    let drawer = null; try { drawer = shiftStats(curShift() || ensureShift()).expected; } catch (e) { }
    const tile = (t, val, c) => `<div class="bg-darkbg border border-bordergold rounded-xl p-3"><div class="text-gray-400 text-[11px]">${t}</div><div class="${c || 'text-white'} font-black text-base">${val}</div></div>`;
    box.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3"><div class="flex justify-between items-center"><h2 class="text-base font-black fx-shim">ملخص اليوم</h2><span class="text-gray-400 text-xs">${today}</span></div>
      <div class="grid grid-cols-2 gap-2">${tile('إجمالي المبيعات', fmt(sales) + ' ج.م', 'text-gold')}${tile('عدد الفواتير', fmt(invs.length))}${tile('المحصّل فعلاً النهارده', fmt(collected) + ' ج.م', 'text-emerald-300')}${tile('كاش', fmt(pay.cash))}${tile('إنستا باي', fmt(pay.visa))}${tile('محفظة', fmt(pay.wallet))}${prepaidIn > 0 ? tile('مدفوع مقدماً (عربون اتحصّل قبل كده)', fmt(prepaidIn)) : ''}${tile('الخصومات', fmt(disc))}${tile('المصروفات', fmt(exp), 'text-red-300')}${tile('سلف وخصومات موظفين', fmt(adv), 'text-red-300')}${tile('مبيعات المنتجات (' + pQty + ')', fmt(pSales))}${tile('ربح المنتجات (قبل نسبة المصفف)', fmt(pProfit), 'text-emerald-300')}${tile('صافي اليوم (مبيعات - مصروفات - سلف)', fmt(sales - exp - adv), sales - exp - adv < 0 ? 'text-red-300' : 'text-emerald-300')}${drawer === null ? '' : tile('في الدرج دلوقتي', fmt(drawer), 'text-gold')}</div><p class="text-gray-500 text-[11px] leading-relaxed">المبيعات = قيمة الفواتير. المحصّل = اللي دخل فعلاً: العربون يوم ما اتدفع، والمتبقي يوم الزيارة. فمفيش حاجة بتتحسب مرتين.</p></div>`;
}
function renderProductReport() {
    const v = document.getElementById('view-reports'); if (!v) return;
    let box = document.getElementById('rep-prod'); if (!box) { box = document.createElement('div'); box.id = 'rep-prod'; v.appendChild(box); }
    const invs = getFilteredReportInvoices(), m = {};
    invs.forEach(inv => (inv.items || []).forEach(it => { if (it.kind !== 'product') return; const r = m[it.itemId] = m[it.itemId] || { name: it.name, qty: 0, sales: 0, cost: 0, comm: 0 }; const t = it.price * it.qty * invFactor(inv); r.qty += it.qty; r.sales += t; r.cost += Number(it.cost || 0) * it.qty; r.comm += (it.sellerId !== undefined ? it.sellerId : inv.barberId) ? t * (it.commPct !== undefined && it.commPct !== '' ? Number(it.commPct) : Number(appState.prodCommPct || 0)) / 100 : 0; }));
    const rows = Object.values(m).sort((a, b) => b.sales - a.sales);
    box.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-2 text-xs"><h3 class="text-sm font-black text-gold">مبيعات المنتجات (الفترة المختارة)</h3>${rows.map(r => `<div class="grid grid-cols-12 gap-1 border-t border-bordergold/40 pt-1.5"><span class="col-span-4 text-white font-bold">${esc(r.name)}</span><span class="col-span-2 text-center text-gray-300">${r.qty}</span><span class="col-span-2 text-center text-gold font-black">${fmt(r.sales)}</span><span class="col-span-2 text-center text-emerald-300">${fmt(r.sales - r.cost - r.comm)}</span><span class="col-span-2 text-center text-gray-400">${fmt(r.comm)}</span></div>`).join('') || '<p class="text-gray-500">مفيش مبيعات منتجات.</p>'}${rows.length ? '<div class="grid grid-cols-12 gap-1 text-gray-500 text-[10px]"><span class="col-span-4">المنتج</span><span class="col-span-2 text-center">الكمية</span><span class="col-span-2 text-center">المبيعات</span><span class="col-span-2 text-center">صافي الربح</span><span class="col-span-2 text-center">عمولة المصفف</span></div>' : ''}</div>`;
}

let catTab = 'svc';
function catShow(t) {
    catTab = t; const p = t === 'prod';
    document.getElementById('cat-t-svc').classList.toggle('on', !p); document.getElementById('cat-t-prod').classList.toggle('on', p);
    document.getElementById('cat-svc-head').classList.toggle('hidden', p); document.getElementById('catalog-manage-list').classList.toggle('hidden', p); document.getElementById('prod-root').classList.toggle('hidden', !p);
    if (p) renderProducts();
}
