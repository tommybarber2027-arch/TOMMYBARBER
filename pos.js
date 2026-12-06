        // 1. POS
        // ---- فاتورة مفتوحة لكل مصفف شعر (زي ترابيزات المطعم) + "بدون مصفف شعر" للمنتجات ----
        const SHOP = '__shop', DRAFTS_KEY = 'tb_open_drafts_v1';
        let drafts = {}, editPrevKey = null, draftsInit = false;
        const newDraft = () => ({ items: [], paymentMethod: 'cash', discount: 0, name: '', phone: '', notes: '' });
        const posKey = () => selectedBarberId || SHOP;
        const draftQty = k => (drafts[k] ? drafts[k].items.reduce((s, i) => s + i.qty, 0) : 0);
        function stashFields() {
            const g = id => document.getElementById(id); if (!g('inv-client-name')) return;
            currentDraft.name = g('inv-client-name').value; currentDraft.phone = g('inv-client-phone').value; currentDraft.notes = g('inv-notes').value;
        }
        function loadFields() {
            const g = id => document.getElementById(id); if (!g('inv-client-name')) return;
            g('inv-client-name').value = currentDraft.name || ''; g('inv-client-phone').value = currentDraft.phone || ''; g('inv-notes').value = currentDraft.notes || ''; g('inv-discount-input').value = currentDraft.discount || 0;
            document.getElementById('inv-client-lookup-badge')?.classList.add('hidden');
        }
        function persistDrafts() {
            try { const o = {}; Object.keys(drafts).forEach(k => { const d = drafts[k]; if (d && (d.items.length || d.name || d.phone || d.notes)) o[k] = d; }); localStorage.setItem(DRAFTS_KEY, JSON.stringify(o)); } catch (e) { }
        }
        function restoreDrafts() {
            if (draftsInit) return; draftsInit = true;
            try { const o = JSON.parse(localStorage.getItem(DRAFTS_KEY) || '{}'); Object.keys(o).forEach(k => { if (o[k] && Array.isArray(o[k].items)) drafts[k] = Object.assign(newDraft(), o[k]); }); } catch (e) { }
            const d = drafts[posKey()]; if (d && !editingInvoiceId) { currentDraft = d; loadFields(); }
        }
        function selectBarber(id) {
            if (editingInvoiceId) { selectedBarberId = id; renderPOS(); return; }
            stashFields(); drafts[posKey()] = currentDraft;
            selectedBarberId = id; currentDraft = drafts[posKey()] || newDraft(); drafts[posKey()] = currentDraft;
            loadFields(); renderPOS();
        }
        function selectCategory(id) {
            selectedCategoryId = id; servicesBoxVisible = true;
            document.getElementById('pos-items-grid').classList.remove('hidden');
            document.getElementById('toggle-services-btn').textContent = 'إخفاء';
            renderPOSCatalog();
        }
        function toggleServicesBox() {
            servicesBoxVisible = !servicesBoxVisible;
            document.getElementById('pos-items-grid').classList.toggle('hidden', !servicesBoxVisible);
            document.getElementById('toggle-services-btn').textContent = servicesBoxVisible ? 'إخفاء' : 'إظهار';
        }
        function scrollToServices() { document.getElementById('pos-categories-grid')?.scrollIntoView({ behavior: 'smooth' }); }
        function scrollToInvoiceDrawer() { document.getElementById('pos-invoice-drawer')?.scrollIntoView({ behavior: 'smooth' }); }

        function renderPOS() {
            const activeBarbers = appState.barbers.filter(b => !b.hidden && (isPerf(b) || (appState.chairMode && (appState.chairs || []).some(c => c.workerId === b.id))));
            if (selectedBarberId !== SHOP && !activeBarbers.some(b => b.id === selectedBarberId)) selectedBarberId = SHOP;
            restoreDrafts(); if (!editingInvoiceId) drafts[posKey()] = currentDraft;

            const shopSel = selectedBarberId === SHOP, shopQ = draftQty(SHOP);
            const shopBtn = `<button type="button" onclick="selectBarber('${SHOP}')" class="relative bg-panelbg border ${shopSel ? 'border-gold bg-golddark/40' : 'border-bordergold hover:border-gold/40'} rounded-2xl p-3.5 text-center transition flex flex-col items-center gap-1.5">
                        ${shopQ ? `<span class="absolute top-2 left-2 min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-black text-[10px] font-black flex items-center justify-center">${shopQ}</span>` : ''}
                        <div class="w-12 h-12 rounded-full border ${shopSel ? 'border-gold text-gold' : 'border-bordergold text-gray-400'} flex items-center justify-center text-lg"><i class="fa-solid fa-store"></i></div>
                        <span class="text-xs font-black ${shopSel ? 'text-gold' : 'text-white'}">الصالون</span><span class="text-[10px] px-2 py-0.5 rounded-full bg-darkbg text-gray-400">بدون عمولة</span></button>`;
            document.getElementById('pos-barbers-grid').innerHTML = shopBtn + activeBarbers.map(b => {
                const isSel = selectedBarberId === b.id;
                const isSkin = (b.role || 'barber') === 'skincare';
                return `
                    <button type="button" onclick="selectBarber('${b.id}')" class="relative bg-panelbg border ${isSel ? 'border-gold bg-golddark/40' : 'border-bordergold hover:border-gold/40'} rounded-2xl p-3.5 text-center transition flex flex-col items-center gap-1.5">
                        ${isSel ? `<span class="absolute top-2 right-2 w-4 h-4 rounded-full bg-gold text-black text-[10px] font-black flex items-center justify-center">✓</span>` : ''}
                        ${draftQty(b.id) ? `<span class="absolute top-2 left-2 min-w-[18px] h-[18px] px-1 rounded-full bg-gold text-black text-[10px] font-black flex items-center justify-center">${draftQty(b.id)}</span>` : ''}
                        <div class="w-12 h-12 rounded-full border ${isSel ? 'border-gold text-gold' : 'border-bordergold text-gray-400'} flex items-center justify-center text-lg">
                            <i class="fa-solid ${isSkin ? 'fa-spa' : 'fa-scissors'}"></i>
                        </div>
                        <span class="text-xs font-black ${isSel ? 'text-gold' : 'text-white'}">${b.name}</span>
                        <span class="text-[10px] px-2 py-0.5 rounded-full ${isSkin ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-800/50' : 'bg-darkbg text-gray-400'}">${esc(roleLabel(b.role || 'barber'))}</span>
                    </button>
                `;
            }).join('');
            renderPOSCatalog();
            renderInvoicePanel();
        }

        function renderPOSCatalog() {
            const q = (document.getElementById('pos-search-input')?.value || '').trim().toLowerCase();
            ensureProducts();
            document.getElementById('pos-categories-grid').innerHTML = appState.categories.map(cat => {
                const isSel = selectedCategoryId === cat.id && !q;
                const isP = cat.id === PROD_CAT; if (isP && !prodActive().length) return ''; const countInCat = isP ? prodActive().length : appState.catalog.filter(i => i.category === cat.id && !i.hidden).length;
                const selectedQty = currentDraft.items.filter(x => x.category === cat.id).reduce((s, x) => s + x.qty, 0);
                return `
                    <button type="button" onclick="selectCategory('${cat.id}')" class="relative bg-panelbg border ${isSel ? 'border-gold bg-golddark/40' : 'border-bordergold hover:border-gold/40'} rounded-2xl p-3 text-center transition flex flex-col items-center justify-center gap-1.5 min-h-[115px]">
                        ${selectedQty > 0 ? `<span class="absolute top-2 right-2 w-5 h-5 rounded-full bg-gold text-black text-[11px] font-black flex items-center justify-center">${selectedQty}</span>` : ''}
                        <div class="w-11 h-11 rounded-full border ${isSel ? 'border-gold text-gold' : 'border-bordergold text-gold/80'} flex items-center justify-center text-base">
                            <i class="fa-solid ${cat.icon || 'fa-scissors'}"></i>
                        </div>
                        <span class="text-xs font-black text-white leading-tight">${cat.name}</span>
                        <span class="text-[10px] text-gray-500">${countInCat} ${isP ? 'منتج' : 'خدمة'}</span>
                    </button>
                `;
            }).join('');

            const catObj = appState.categories.find(c => c.id === selectedCategoryId);
            const prodItems = prodActive().map(x => ({ id: x.id, name: x.name, price: x.price, icon: x.icon, category: PROD_CAT, _st: stockAvail(x.id) }));
            const items = q ? appState.catalog.filter(i => !i.hidden && i.name.toLowerCase().includes(q)).concat(prodItems.filter(i => i.name.toLowerCase().includes(q))) : (selectedCategoryId === PROD_CAT ? prodItems : appState.catalog.filter(i => !i.hidden && i.category === selectedCategoryId));
            document.getElementById('pos-selected-cat-title').textContent = q ? `نتائج البحث: "${q}"` : (catObj ? catObj.name : 'الخدمات والأسعار');

            document.getElementById('pos-items-grid').innerHTML = items.map(item => {
                const inCart = currentDraft.items.find(x => x.itemId === item.id);
                return `
                    <button type="button" onclick="addServiceToDraft('${item.id}')" class="relative bg-darkbg border ${inCart ? 'border-gold bg-golddark/40' : 'border-bordergold hover:border-gold/50'} rounded-2xl p-4 text-center transition flex flex-col items-center justify-between gap-2 min-h-[135px]">
                        ${inCart ? `<span class="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-gold text-black text-[11px] font-black flex items-center justify-center">${inCart.qty}</span>` : ''}
                        <div class="w-11 h-11 rounded-full border border-bordergold flex items-center justify-center text-gold text-base">
                            <i class="fa-solid ${item.icon || 'fa-scissors'}"></i>
                        </div>
                        <span class="text-xs font-bold text-white leading-snug">${item.name}</span>
                        <span class="text-sm font-black text-gold">${item.price}</span>${item._st !== undefined ? `<span class="text-[10px] ${item._st <= 0 ? 'text-red-400' : 'text-gray-400'}">${item._st <= 0 ? 'خلص' : 'متاح ' + item._st}</span>` : ''}
                    </button>
                `;
            }).join('');
        }

        function addServiceToDraft(itemId) {
            let item = appState.catalog.find(i => i.id === itemId), prod = null;
            if (!item) { prod = prodById(itemId); if (prod) item = { id: prod.id, name: prod.name, category: PROD_CAT, price: prod.price }; }
            if (!item) return;
            const existing = currentDraft.items.find(x => x.itemId === item.id);
            if (prod && (existing ? existing.qty : 0) + 1 > stockAvail(prod.id)) { showToast('الكمية المتاحة من ' + prod.name + ' خلصت', 'error'); return; }
            if (existing) existing.qty += 1;
            else currentDraft.items.push(prod ? { itemId: item.id, name: item.name, category: PROD_CAT, price: Number(item.price), qty: 1, kind: 'product', cost: Number(prod.cost || 0), commPct: prodPct(prod) } : { itemId: item.id, name: item.name, category: item.category, price: Number(item.price), qty: 1 });
            if (!existing && !prod) { const l = currentDraft.items[currentDraft.items.length - 1]; if (l && item.noComm) l.noComm = true; if (l && item.commPct !== undefined && item.commPct !== '' && item.commPct !== null) l.commPct = Number(item.commPct); }
            if (!editingInvoiceId) drafts[posKey()] = currentDraft;
            persistDrafts();
            renderPOS();
        }

        function updateDraftQty(itemId, delta) {
            const idx = currentDraft.items.findIndex(x => x.itemId === itemId);
            if (idx === -1) return;
            if (delta > 0 && currentDraft.items[idx].kind === 'product' && currentDraft.items[idx].qty + delta > stockAvail(itemId)) { showToast('الكمية المتاحة خلصت', 'error'); return; }
            currentDraft.items[idx].qty += delta;
            if (currentDraft.items[idx].qty <= 0) currentDraft.items.splice(idx, 1);
            if (!editingInvoiceId) drafts[posKey()] = currentDraft;
            persistDrafts();
            renderPOS();
        }

        function setPaymentMethod(method) { currentDraft.paymentMethod = method; if (!editingInvoiceId) { drafts[posKey()] = currentDraft; persistDrafts(); } renderInvoicePanel(); }

        function applyPercentDiscount(pct) {
            const sub = currentDraft.items.reduce((s, i) => s + (i.price * i.qty), 0);
            currentDraft.discount = Math.round((sub * pct) / 100);
            document.getElementById('inv-discount-input').value = currentDraft.discount;
            if (!editingInvoiceId) { drafts[posKey()] = currentDraft; persistDrafts(); }
            renderInvoicePanel();
        }

        function setFixedDiscount(val) { currentDraft.discount = Math.max(0, Number(val) || 0); if (!editingInvoiceId) { drafts[posKey()] = currentDraft; persistDrafts(); } renderInvoicePanel(); }

        function resetCurrentInvoice(all) {
            if (all === true) { drafts = {}; editingInvoiceId = null; editPrevKey = null; currentDraft = newDraft(); }
            else if (editingInvoiceId) { editingInvoiceId = null; if (editPrevKey !== null) selectedBarberId = editPrevKey === SHOP ? SHOP : editPrevKey; editPrevKey = null; currentDraft = drafts[posKey()] || newDraft(); }
            else { delete drafts[posKey()]; currentDraft = newDraft(); }
            drafts[posKey()] = currentDraft; loadFields(); persistDrafts();
            document.getElementById('inv-client-lookup-badge')?.classList.add('hidden');
            renderPOS();
        }

        function lookupClientByPhone(phoneVal) {
            const cleanPhone = (phoneVal || '').trim();
            const badge = document.getElementById('inv-client-lookup-badge');
            const nameInput = document.getElementById('inv-client-name');
            if (!badge) return;
            if (cleanPhone.length < 4) { badge.classList.add('hidden'); return; }
            const existingClient = (appState.clients || []).find(c => c.phone === cleanPhone);
            const pastInvs = appState.invoices.filter(i => !i.deleted && i.clientPhone === cleanPhone);
            if (existingClient || pastInvs.length > 0) {
                const knownName = existingClient ? existingClient.name : pastInvs[0].clientName;
                if (knownName && !nameInput.value.trim()) nameInput.value = knownName;
                const totalSpent = pastInvs.reduce((s, i) => s + Number(i.total || 0), 0);
                badge.innerHTML = `<i class="fa-solid fa-user-check ml-1"></i> عميل مسجل سابقاً: <b>${knownName || 'بدون اسم'}</b> • عدد الزيارات السابقة: <b>${pastInvs.length}</b> • إجمالي مدفوعاته: <b>${fmt(totalSpent)} ج.م</b>`;
                badge.classList.remove('hidden');
            } else {
                badge.classList.add('hidden');
            }
        }

        function sellerSelect(it) {
            const cur = it.sellerId === undefined ? 'inv' : (it.sellerId === '' ? (selectedBarberId === SHOP ? 'inv' : 'shop') : it.sellerId), sh = selectedBarberId === SHOP;
            const invB = sh ? 'الصالون (بدون عمولة)' : 'عن طريق ' + ((appState.barbers.find(b => b.id === selectedBarberId) || {}).name || '');
            const opts = [`<option value="inv" ${cur === 'inv' ? 'selected' : ''}>${esc(invB)}</option>`];
            if (!sh) opts.push(`<option value="shop" ${cur === 'shop' ? 'selected' : ''}>الصالون (بدون عمولة)</option>`);
            appState.barbers.filter(b => isPerf(b) && !b.hidden && b.id !== selectedBarberId).forEach(b => opts.push(`<option value="${b.id}" ${cur === b.id ? 'selected' : ''}>عن طريق ${esc(b.name)}</option>`));
            return `<select onchange="setItemSeller('${it.itemId}', this.value)" style="margin-top:4px;background:#0f0d09;border:1px solid rgba(212,175,55,.35);color:#e8c355;border-radius:8px;padding:2px 6px;font-size:11px;max-width:170px">${opts.join('')}</select>`;
        }
        // عمولة الخدمة بالإيد: مين نفّذها، نسبته، وعمولة البائع (مبلغ أو نسبة)
        const svcCfgOpen = new Set();
        function svcCfgBtn(it) {
            if (selectedBarberId === SHOP) return '';
            const open = svcCfgOpen.has(it.itemId), set = it.doerId || (it.doerPct !== undefined && it.doerPct !== '') || Number(it.sellVal || 0) > 0;
            let h = `<button type="button" onclick="svcCfgToggle('${it.itemId}')" class="block text-[10px] ${set ? 'text-gold' : 'text-gray-400'} underline mt-0.5">${set ? '⚙ عمولة معدّلة' : '⚙ مين نفّذها / العمولة'}</button>`;
            if (!open) return h;
            const inv = selectedBarberId, st = 'background:#0f0d09;border:1px solid rgba(212,175,55,.35);color:#e8c355;border-radius:8px;padding:2px 6px;font-size:11px', diff = it.doerId && it.doerId !== inv;
            const opts = [`<option value="" ${!it.doerId ? 'selected' : ''}>صاحب الفاتورة نفّذها</option>`].concat(appState.barbers.filter(b => !b.hidden && b.id !== inv && (isPerf(b) || b.role === 'assistant')).map(b => `<option value="${b.id}" ${it.doerId === b.id ? 'selected' : ''}>${esc(b.name)} (${esc(roleLabel(b.role))}) نفّذها</option>`)).join('');
            h += `<div class="mt-1 space-y-1 p-2 rounded-lg border border-bordergold/50 bg-darkbg/60">
                <select onchange="svcCfgSet('${it.itemId}','doerId',this.value)" style="${st};max-width:100%">${opts}</select>
                <label class="flex items-center gap-1 text-[10px] text-gray-400">نسبة ${diff ? 'المنفّذ' : 'العمولة'} %<input type="number" min="0" max="100" value="${it.doerPct === undefined ? '' : it.doerPct}" placeholder="تلقائي" onchange="svcCfgSet('${it.itemId}','doerPct',this.value)" style="${st};width:64px"></label>
                ${diff ? `<label class="flex items-center gap-1 text-[10px] text-gray-400">عمولة البائع<input type="number" min="0" value="${it.sellVal || ''}" placeholder="0" onchange="svcCfgSet('${it.itemId}','sellVal',this.value)" style="${st};width:64px"><select onchange="svcCfgSet('${it.itemId}','sellKind',this.value)" style="${st}"><option value="amt" ${it.sellKind !== 'pct' ? 'selected' : ''}>ج.م</option><option value="pct" ${it.sellKind === 'pct' ? 'selected' : ''}>%</option></select></label>` : ''}
            </div>`;
            return h;
        }
        function svcCfgToggle(id) { svcCfgOpen.has(id) ? svcCfgOpen.delete(id) : svcCfgOpen.add(id); renderInvoicePanel(); }
        function svcCfgSet(id, k, v) {
            const it = currentDraft.items.find(x => x.itemId === id); if (!it) return;
            if (k === 'doerId') { if (v) it.doerId = v; else { delete it.doerId; delete it.sellVal; delete it.sellKind; } }
            else if (k === 'doerPct') { if (v === '') delete it.doerPct; else it.doerPct = Math.min(100, Math.max(0, Number(v) || 0)); }
            else if (k === 'sellVal') it.sellVal = Math.max(0, Number(v) || 0);
            else if (k === 'sellKind') it.sellKind = v === 'pct' ? 'pct' : 'amt';
            renderInvoicePanel();
        }
        function setItemSeller(itemId, v) {
            const it = currentDraft.items.find(x => x.itemId === itemId); if (!it) return;
            if (v === 'inv') delete it.sellerId; else if (v === 'shop') it.sellerId = ''; else it.sellerId = v;
            renderInvoicePanel();
        }
        function renderInvoicePanel() {
            const nextId = editingInvoiceId || (appState.invoices.length > 0 ? Math.max(...appState.invoices.map(i => i.id)) + 1 : 1);
            const barberName = selectedBarberId === SHOP ? 'الصالون (بدون عمولة)' : (appState.barbers.find(b => b.id === selectedBarberId)?.name || '--');
            document.getElementById('inv-panel-title').textContent = editingInvoiceId ? `تعديل فاتورة رقم ${editingInvoiceId}` : `فاتورة جديدة رقم ${nextId}`;
            document.getElementById('inv-panel-barber-name').textContent = selectedBarberId === SHOP ? barberName : `المصفف: ${barberName}`;

            const list = document.getElementById('inv-items-list');
            if (currentDraft.items.length === 0) {
                list.innerHTML = `<div class="h-40 flex items-center justify-center text-gray-500 text-xs">لم يتم إضافة خدمات بعد</div>`;
            } else {
                list.innerHTML = currentDraft.items.map(it => `
                    <div class="py-2.5 flex items-center justify-between text-xs">
                        <div class="space-y-1">
                            <span class="font-bold text-white block">${it.name}</span>${it.kind === 'product' ? sellerSelect(it) : svcCfgBtn(it)}
                            <div class="flex items-center gap-2 text-[11px] text-gray-400">
                                <span>${it.price} × قطعة</span>
                                <div class="flex items-center gap-1.5 bg-darkbg border border-bordergold rounded-lg px-2 py-0.5">
                                    <button type="button" onclick="updateDraftQty('${it.itemId}', 1)" class="text-white font-black">+</button>
                                    <span class="font-bold text-white px-1">${it.qty}</span>
                                    <button type="button" onclick="updateDraftQty('${it.itemId}', -1)" class="text-white font-black">-</button>
                                </div>
                            </div>
                        </div>
                        <div class="flex flex-col items-end gap-1.5">
                            <span class="font-black text-gold text-sm">${it.price * it.qty}</span>
                            <button type="button" onclick="updateDraftQty('${it.itemId}', -999)" class="text-gray-400 hover:text-red-400 text-xs"><i class="fa-solid fa-xmark"></i></button>
                        </div>
                    </div>
                `).join('');
            }

            try { pmRenderGrid(); } catch (e) { }

            const subtotal = currentDraft.items.reduce((s, i) => s + (i.price * i.qty), 0);
            const total = Math.max(0, subtotal - (Number(currentDraft.discount) || 0));
            const totalQty = currentDraft.items.reduce((s, i) => s + i.qty, 0);
            if (!editingInvoiceId) { drafts[posKey()] = currentDraft; stashFields(); persistDrafts(); }
            document.getElementById('inv-subtotal-text').textContent = `المجموع ${subtotal}`;
            document.getElementById('inv-total-text').textContent = total;
            document.getElementById('mobile-bar-summary').textContent = `${totalQty} خدمة • ${total}`;
        }

        function saveInvoice(shouldPrint) {
            if (currentDraft.items.length === 0) { showToast('اختر خدمة أو منتج واحد على الأقل', 'error'); return; }
            const lack = currentDraft.items.find(i => i.kind === 'product' && i.qty > stockAvail(i.itemId)); if (lack) { showToast('الكمية المتاحة من ' + lack.name + ' مش كفاية', 'error'); return; }
            stashFields();
            const subtotal = currentDraft.items.reduce((s, i) => s + (i.price * i.qty), 0);
            const discount = Math.min(subtotal, Math.max(0, Number(currentDraft.discount) || 0));   // الخصم مايزيدش عن المجموع، وإلا التقارير بتحسب خصم أكبر من الفلوس اللي اتدفعت
            const total = Math.max(0, subtotal - discount);
            const isShop = selectedBarberId === SHOP, bId = isShop ? '' : selectedBarberId, barberName = isShop ? 'الصالون' : (appState.barbers.find(b => b.id === selectedBarberId)?.name || '--');
            const clientName = document.getElementById('inv-client-name').value.trim();
            const clientPhone = document.getElementById('inv-client-phone').value.trim();
            const notes = document.getElementById('inv-notes').value.trim();

            if ((clientName && !clientPhone) || (!clientName && clientPhone)) {
                showToast('عند تسجيل بيانات عميل يجب إدخال الاسم ورقم التليفون معاً', 'error');
                return;
            }

            if (clientName && clientPhone) {
                if (!appState.clients) appState.clients = [];
                if (!appState.clients.find(c => c.phone === clientPhone)) {
                    appState.clients.unshift({ id: 'c-' + Date.now(), name: clientName, phone: clientPhone, createdAt: getTodayISO() });
                }
            }

            let savedInv = null;
            if (editingInvoiceId) {
                const existing = appState.invoices.find(i => i.id === editingInvoiceId);
                if (existing) {
                    Object.assign(existing, { barberId: bId, barberName, clientName, clientPhone, notes, paymentMethod: currentDraft.paymentMethod, subtotal, discount, total, items: JSON.parse(JSON.stringify(currentDraft.items)) });
                    savedInv = existing; try { dwClosedNote(existing); } catch (e) { }
                    logAudit(`تعديل الفاتورة رقم ${existing.id}`);
                }
            } else {
                const nextId = Math.max(appState.lastInvId || 0, appState.invoices.length > 0 ? Math.max(...appState.invoices.map(i => i.id)) : 0) + 1;
                savedInv = {
                    id: nextId, uid: invUid(), date: getTodayISO(), time: getTimeStr(), barberId: bId, barberName,
                    clientName, clientPhone, notes, paymentMethod: currentDraft.paymentMethod, subtotal, discount, total,
                    cashierName: currentUser ? currentUser.displayName : 'omar', shiftId: ensureShift().id, deleted: false, items: JSON.parse(JSON.stringify(currentDraft.items))
                };
                appState.invoices.unshift(savedInv);
                logAudit(`حفظ فاتورة رقم ${savedInv.id} بقيمة ${savedInv.total} ج.م`);
            }

            saveState();
            resetCurrentInvoice();
            renderAll();
            if (shouldPrint && savedInv) openThermalReceipt(savedInv, true);
            else showToast(`تم حفظ الفاتورة رقم ${savedInv.id}`);
        }
