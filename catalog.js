        // 4. CATALOG
        // بيضيف الخدمات الجاهزة الناقصة بس (بالاسم) من غير ما يلمس أي خدمة أو سعر موجود
        function addReadyServices() {
            let nc = 0, ns = 0;
            READY_CATS.forEach(c => { if (!appState.categories.some(x => x.id === c.id)) { appState.categories.push({ ...c }); nc++; } });
            READY_SVCS.forEach(r => {
                if (appState.catalog.some(x => x.name === r.name)) return;
                let id = r.id; while (appState.catalog.some(x => x.id === id)) id = r.id + '_' + Date.now().toString(36);
                const cat = appState.categories.some(x => x.id === r.category) ? r.category : (appState.categories[0] || {}).id;
                appState.catalog.push({ ...r, id, category: cat }); ns++;
            });
            if (ns || nc) { saveState(); renderCatalogManagement(); }
            showToast(ns ? 'تم إضافة ' + ns + ' خدمة جاهزة (ممكن تعدّل الأسعار)' : 'كل الخدمات الجاهزة موجودة عندك');
        }
        function renderCatalogManagement() {
            document.getElementById('catalog-manage-list').innerHTML = appState.categories.filter(c => c.id !== PROD_CAT).map(cat => {
                const items = appState.catalog.filter(i => i.category === cat.id);
                return `
                    <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3">
                        <div class="flex items-center justify-between border-b border-bordergold/60 pb-2.5">
                            <div class="flex items-center gap-2">
                                <span class="w-8 h-8 rounded-full border border-gold/40 text-gold flex items-center justify-center text-xs"><i class="fa-solid ${cat.icon || 'fa-scissors'}"></i></span>
                                <h3 class="text-sm font-black text-white">${cat.name}</h3>
                            </div>
                            <div class="flex items-center gap-2">
                                <button onclick="openItemModal('${cat.id}')" class="px-3 py-1.5 rounded-xl bg-gold text-black text-xs font-black">+ خدمة</button>
                                <button onclick="openCategoryModal('${cat.id}')" class="px-3 py-1.5 rounded-xl border border-bordergold bg-darkbg text-xs text-gray-300 hover:border-gold">تعديل القسم</button>
                            </div>
                        </div>
                        <div class="divide-y divide-bordergold/40 text-xs">
                            ${items.map(it => `
                                <div class="py-2.5 flex items-center justify-between ${it.hidden ? 'opacity-50' : ''}">
                                    <span class="font-bold text-white">${it.name}${it.noComm ? ' <span class="text-[10px] text-sky-300 font-bold">(بدون عمولة)</span>' : ''}${it.hidden ? ' <span class="text-[10px] text-amber-300 font-bold">(مخفية)</span>' : ''}</span>
                                    <div class="flex items-center gap-4">
                                        <span class="font-black text-gold">${it.price} ج.م</span>
                                        <button onclick="openItemModal('${cat.id}', '${it.id}')" class="px-3 py-1 rounded-lg border border-bordergold bg-darkbg hover:border-gold text-gray-300 font-bold">تعديل</button>
                                        <button onclick="svcHide('${it.id}')" class="px-3 py-1 rounded-lg border border-amber-700/60 bg-amber-950/20 text-amber-300 font-bold">${it.hidden ? 'إظهار' : 'إخفاء'}</button>${isMaster(currentUser) ? `<button onclick="svcDelete('${it.id}')" class="px-3 py-1 rounded-lg border border-red-800/60 bg-red-950/30 text-red-300 font-bold">حذف</button>` : ''}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                `;
            }).join('');
        }

        function openCategoryModal(id = null) {
            if (id) {
                const c = appState.categories.find(x => x.id === id);
                document.getElementById('cat-modal-title').textContent = 'تعديل القسم';
                document.getElementById('edit-cat-id').value = c.id;
                document.getElementById('edit-cat-name').value = c.name;
                document.getElementById('edit-cat-icon').value = c.icon || 'fa-scissors';
            } else {
                document.getElementById('cat-modal-title').textContent = 'قسم جديد';
                document.getElementById('edit-cat-id').value = '';
                document.getElementById('edit-cat-name').value = '';
                document.getElementById('edit-cat-icon').value = 'fa-scissors';
            }
            document.getElementById('category-modal').classList.remove('hidden');
        }

        function saveCategory(e) {
            e.preventDefault();
            const id = document.getElementById('edit-cat-id').value;
            const name = document.getElementById('edit-cat-name').value.trim();
            const icon = document.getElementById('edit-cat-icon').value;
            if (id) { Object.assign(appState.categories.find(x => x.id === id), { name, icon }); logAudit(`تعديل قسم: ${name}`); }
            else { appState.categories.push({ id: 'cat_' + Date.now(), name, icon }); logAudit(`إضافة قسم جديد: ${name}`); }
            saveState(); closeModal('category-modal'); renderAll(); showToast('تم حفظ القسم');
        }

        function openItemModal(catId, itemId = null) {
            document.getElementById('edit-item-cat').value = catId;
            if (itemId) {
                const it = appState.catalog.find(x => x.id === itemId);
                document.getElementById('edit-item-id').value = it.id;
                document.getElementById('edit-item-name').value = it.name;
                document.getElementById('edit-item-price').value = it.price; document.getElementById('edit-item-nocomm').checked = !!it.noComm; document.getElementById('edit-item-commpct').value = (it.commPct === undefined || it.commPct === '' || it.commPct === null) ? '' : it.commPct;
            } else {
                document.getElementById('edit-item-id').value = '';
                document.getElementById('edit-item-name').value = '';
                document.getElementById('edit-item-price').value = ''; document.getElementById('edit-item-nocomm').checked = false; document.getElementById('edit-item-commpct').value = '';
            }
            svcModalBtns();
            document.getElementById('item-modal').classList.remove('hidden');
        }
        // إخفاء الخدمة (بتختفي من الكاشير والحجز وتفضل في الفواتير القديمة) / حذفها نهائي (المدير الأساسي بس)
        function svcHide(id) {
            const it = appState.catalog.find(x => x.id === id); if (!it) return;
            if (!currentUser?.permissions?.catalog) { showToast('غير مصرح لك', 'error'); return; }
            it.hidden = !it.hidden; logAudit((it.hidden ? 'إخفاء الخدمة: ' : 'إظهار الخدمة: ') + it.name); saveState(); closeModal('item-modal'); renderAll(); showToast(it.hidden ? 'تم إخفاء الخدمة (بتظهر باهتة هنا وتقدر تظهرها)' : 'تم إظهار الخدمة');
        }
        function svcDelete(id) {
            const it = appState.catalog.find(x => x.id === id); if (!it) return;
            if (!isMaster(currentUser)) { showToast('الحذف النهائي للمدير الأساسي بس', 'error'); return; }
            askConfirm(`تحذف "${esc(it.name)}" نهائي؟ الفواتير القديمة هتفضل بأسمها وسعرها. لو مش متأكد الأفضل تخفيها.`, () => { appState.catalog = appState.catalog.filter(x => x.id !== id); logAudit('حذف الخدمة: ' + it.name); saveState(); closeModal('item-modal'); renderAll(); showToast('تم حذف الخدمة'); }, 'احذف نهائي');
        }
        function svcModalBtns() { const id = document.getElementById('edit-item-id').value, it = appState.catalog.find(x => x.id === id), w = document.getElementById('edit-item-extra'); if (!w) return; w.classList.toggle('hidden', !it); if (!it) return; w.innerHTML = `<button type="button" onclick="svcHide('${id}')" class="py-2.5 rounded-xl border border-amber-700/60 bg-amber-950/20 text-amber-300 font-bold">${it.hidden ? 'إظهار الخدمة' : 'إخفاء الخدمة'}</button>${isMaster(currentUser) ? `<button type="button" onclick="svcDelete('${id}')" class="py-2.5 rounded-xl border border-red-800/60 bg-red-950/30 text-red-300 font-bold">حذف نهائي</button>` : ''}`; }

        function saveCatalogItem(e) {
            e.preventDefault();
            const id = document.getElementById('edit-item-id').value;
            const category = document.getElementById('edit-item-cat').value;
            const name = document.getElementById('edit-item-name').value.trim();
            const price = Number(document.getElementById('edit-item-price').value);
            const catObj = appState.categories.find(c => c.id === category), noComm = document.getElementById('edit-item-nocomm').checked, cpv = document.getElementById('edit-item-commpct').value, commPct = cpv === '' ? '' : Math.min(100, Math.max(0, Number(cpv)));
            if (id) { Object.assign(appState.catalog.find(x => x.id === id), { name, price, noComm, commPct }); logAudit(`تعديل خدمة: ${name}`); }
            else { appState.catalog.push({ id: 's-' + Date.now(), category, name, price, noComm, commPct, icon: catObj?.icon || 'fa-scissors' }); logAudit(`إضافة خدمة: ${name}`); }
            saveState(); closeModal('item-modal'); renderAll(); showToast('تم حفظ الخدمة');
        }
