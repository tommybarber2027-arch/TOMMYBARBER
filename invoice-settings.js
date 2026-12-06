        // ===================== INVOICE / RECEIPT SETTINGS =====================
        const DEFAULT_INV_SET = { showLogo: true, logo: 'md', showAddress: true, showPhone: true, showDateTime: true, showBarber: true, showClient: true, showCashier: false, showPayment: true, showDiscount: true, showPayNumbers: false, showNotes: false, title: '', address: '', phone: '', paynum: '', footer1: 'شكراً لزيارتكم', footer2: 'مع تحيات {name}', logoData: '', note: '', paper: '80', font: 'md' };
        const INV_TOG = ['showLogo', 'showAddress', 'showPhone', 'showDateTime', 'showBarber', 'showClient', 'showCashier', 'showPayment', 'showDiscount', 'showPayNumbers', 'showNotes'];
        const INV_TXT = ['title', 'address', 'phone', 'paynum', 'footer1', 'footer2', 'note'];
        const INV_SEL = ['paper', 'font', 'logo'];
        const getInvSettings = () => Object.assign({}, DEFAULT_INV_SET, appState.invoiceSettings || {});
        // العنوان/التليفون/أرقام الدفع بقوا كلهم بيتعدّلوا من جوه إعدادات الفاتورة بس، مش من بيانات الصالون. الدوال دي مصدر واحد موحّد لأي حد محتاج القيم دي (الفاتورة، صفحة الحجز، باركود الدفع)
        // ملحوظة: الرجوع لـ salonInfo القديمة بيحصل بس لو الترحيل (invMigrateContact) لسه ما حصلش؛ بعد ما يحصل مرة، فضي الحقل هنا تبقى قيمته فاضية فعلاً (عشان لو العميل مسح العنوان/التليفون قصداً من إعدادات الفاتورة، ما يرجعش يظهر تاني من القديم)
        function invAddr() { const S = getInvSettings(), si = appState.salonInfo || {}; return (S.address || '').trim() || (appState.invMig === 1 ? '' : (si.address || '')); }
        function invPhone() { const S = getInvSettings(), si = appState.salonInfo || {}; return (S.phone || '').trim() || (appState.invMig === 1 ? '' : (si.phone || '')); }
        function invPayNum() { const S = getInvSettings(), si = appState.salonInfo || {}; return (S.paynum || '').trim() || (appState.invMig === 1 ? '' : (si.paymentNumbers || '')); }
        // ترحيل مرة واحدة بس: لو حد كان كاتب عنوان/تليفون/أرقام دفع في بيانات الصالون القديمة (قبل ما يتفصلوا)، نقلها لإعدادات الفاتورة الجديدة عشان ما يضيعش
        function invMigrateContact() {
            if (!appState || appState.invMig === 1) return;
            appState.invoiceSettings = appState.invoiceSettings || {};
            const S = appState.invoiceSettings, si = appState.salonInfo || {};
            if (!S.address && si.address) S.address = si.address;
            if (!S.phone && si.phone) S.phone = si.phone;
            if (!S.paynum && si.paymentNumbers) S.paynum = si.paymentNumbers;
            appState.invMig = 1;
            try { saveState(true); } catch (e) { }   // quiet: ترحيل بيانات بس، مش تعديل حقيقي - لو سجّلناه كتعديل (_ts جديد) ممكن جهاز قديم يرجّع بيانات تانية أحدث فوق بالغلط وقت الدمج مع السحابة
        }
        let invLogoData = '';
        function setInvForm(S) {
            invLogoData = S.logoData || '';
            INV_TOG.forEach(k => { const e = document.getElementById('inv-s-' + k); if (e) e.checked = !!S[k]; });
            INV_TXT.forEach(k => { const e = document.getElementById('inv-s-' + k); if (e) e.value = S[k] || ''; });
            INV_SEL.forEach(k => { const e = document.getElementById('inv-s-' + k); if (e) e.value = S[k]; });
        }
        function readInvForm() {
            const S = {};
            INV_TOG.forEach(k => { const e = document.getElementById('inv-s-' + k); S[k] = e ? e.checked : DEFAULT_INV_SET[k]; });
            INV_TXT.forEach(k => { const e = document.getElementById('inv-s-' + k); S[k] = e ? e.value.trim() : DEFAULT_INV_SET[k]; });
            INV_SEL.forEach(k => { const e = document.getElementById('inv-s-' + k); S[k] = e ? e.value : DEFAULT_INV_SET[k]; });
            S.logoData = invLogoData;
            return S;
        }
        function applyPaper(S) {
            const w = S.paper === '58' ? 58 : 80;
            let st = document.getElementById('page-style');
            if (!st) { st = document.createElement('style'); st.id = 'page-style'; document.head.appendChild(st); }
            st.textContent = `@page{size:${w}mm auto;margin:0}`;
            document.documentElement.style.setProperty('--rw', (w - 8) + 'mm');
        }
        function buildReceiptHtml(inv, S, ov) {
            ov = ov || {};
            const si = appState.salonInfo || {};
            const name = ((S.title || '').trim() || si.name || 'صالوني').toUpperCase();
            const address = (S.address || '').trim() || (appState.invMig === 1 ? '' : (si.address || ''));
            const phone = (S.phone || '').trim() || (appState.invMig === 1 ? '' : (si.phone || ''));
            const payNums = ov.payNumbers != null ? ov.payNumbers : ((S.paynum || '').trim() || (appState.invMig === 1 ? '' : (si.paymentNumbers || '')));
            const payLabels = PAYLBL;
            const fs = { sm: 10, md: 12, lg: 14 }[S.font] || 12;
            const lw = { sm: 12, md: 16, lg: 22 }[S.logo] || 16;
            const dash = 'border-bottom:1px dashed #000;padding-bottom:6px;margin-bottom:6px;';
            const row = (a, b, x) => `<div style="display:flex;justify-content:space-between;gap:8px;${x || ''}"><span>${a}</span><span>${b}</span></div>`;
            let h = `<div style="font-size:${fs}px;line-height:1.55;color:#000">`;
            h += `<div style="text-align:center;${dash}">`;
            if (S.showLogo && S.logoData) h += `<img src="${S.logoData}" alt="" style="display:block;margin:0 auto 4px;width:${lw}mm;height:${lw}mm;border-radius:50%;object-fit:contain">`;
            else if (S.showLogo) h += `<img src="receipt-logo.webp" alt="" style="display:block;margin:0 auto 4px;width:${lw}mm;height:${lw}mm;border-radius:50%;object-fit:contain">`;
            h += `<div class="rec-salon-name" style="font-weight:900;font-size:1.5em;line-height:1.25">${esc(name)}</div>`;
            if (S.showAddress && address) h += `<div style="font-size:.92em">${esc(address)}</div>`;
            if (S.showPhone && phone) h += `<div dir="ltr" style="font-size:.92em;font-family:monospace">${esc(phone)}</div>`;
            h += `</div><div style="${dash}font-size:.92em">`;
            h += row(`فاتورة: #<b>${esc(inv.id)}</b>`, S.showDateTime ? `${esc(inv.date)} • ${esc(formatTime12(inv.time))}` : '');
            if (S.showBarber || S.showClient) h += row(S.showBarber ? `المصفف: <b>${esc(inv.barberName || '-')}</b>` : '', S.showClient ? `العميل: <b>${esc(inv.clientName || '-')}</b>` : '');
            if (S.showCashier && inv.cashierName) h += row(`الكاشير: <b>${esc(inv.cashierName)}</b>`, '');
            h += `</div><div style="${dash}">`;
            {   // البيان: مقسّم بأقسام، وكل بند: الاسم + (الكمية × السعر) + الإجمالي
                const cn = id => (id === 'cat_products' ? 'المنتجات' : ((appState.categories || []).find(c => c.id === id) || {}).name) || 'خدمات', grp = [], seen = {};
                (inv.items || []).forEach(i => { const k = i.kind === 'product' ? 'cat_products' : (i.category || ''); if (!(k in seen)) { seen[k] = []; grp.push(k); } seen[k].push(i); });
                h += `<div style="display:flex;justify-content:space-between;font-weight:900;font-size:.9em;border-bottom:1px solid #000;padding-bottom:2px;margin-bottom:3px"><span>البيان</span><span>الإجمالي</span></div>`;
                h += grp.map(k => (grp.length > 1 ? `<div style="font-weight:900;font-size:.85em;margin:5px 0 1px;color:#333">▪ ${esc(cn(k))}</div>` : '') + seen[k].map(i => `<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline;margin-bottom:2px"><span style="flex:1"><b>${esc(i.name)}</b>${i.qty > 1 || i.offer ? `<br><span style="font-size:.85em;color:#444">${i.qty > 1 ? i.qty + ' × ' : ''}${i.offer && i.origPrice ? `<s>${i.origPrice}</s> ` : ''}${i.price} ج.م${i.offer ? ' • ' + esc(i.offer) : ''}</span>` : ''}</span><b style="white-space:nowrap">${i.price * i.qty} ج.م</b></div>`).join('')).join('');
            }
            h += `</div><div style="font-size:.92em">`;
            h += row('المجموع:', `${inv.subtotal} ج.م`);
            if (S.showDiscount) h += row('الخصم:', `${inv.discount} ج.م`);
            if (S.showPayment) h += row('طريقة الدفع:', esc(payLabels[inv.paymentMethod] || inv.paymentMethod));
            h += row('الإجمالي:', `${inv.total} ج.م`, 'font-size:1.15em;font-weight:900;border-top:1px solid #000;margin-top:4px;padding-top:4px');
            if (inv.prepaid > 0) { h += row('مدفوع مقدماً (عربون):', `${inv.prepaid} ج.م`); h += row('المدفوع الآن:', `${inv.total - inv.prepaid} ج.م`, 'font-weight:900'); }
            h += `</div>`;
            if (S.showPayNumbers && payNums && inv.paymentMethod && inv.paymentMethod !== 'cash') h += `<div style="text-align:center;font-size:.9em;margin-top:6px">${esc(payNums)}</div>`;
            if (S.showNotes && inv.notes) h += `<div style="font-size:.9em;margin-top:6px">ملاحظات: ${esc(inv.notes)}</div>`;
            const f1 = (S.footer1 || '').replace(/\{name\}/g, name), f2 = (S.footer2 || '').replace(/\{name\}/g, name), nt = (S.note || '').replace(/\{name\}/g, name);
            const foot = [f1, f2].filter(Boolean).map(esc).join('<br>');
            if (foot || nt) h += `<div style="text-align:center;font-weight:700;font-size:.92em;border-top:1px dashed #000;margin-top:8px;padding-top:6px">${foot}${foot && nt ? '<br>' : ''}${nt ? `<span style="font-weight:400">${esc(nt)}</span>` : ''}</div>`;
            return h + `</div>`;
        }
        function openThermalReceipt(inv, autoPrint = false) {
            if (typeof inv !== 'object') inv = appState.invoices.find(i => i.id === inv);
            if (!inv) return;
            const S = getInvSettings();
            applyPaper(S);
            document.getElementById('printable-receipt').innerHTML = buildReceiptHtml(inv, S);
            document.getElementById('receipt-modal').classList.remove('hidden');
            if (autoPrint) setTimeout(() => window.print(), 300);
        }
        function updateInvPreview() {
            const el = document.getElementById('inv-preview'); if (!el) return;
            const S = readInvForm();
            const sample = { id: 1, date: getTodayISO(), time: getTimeStr(), barberName: (appState.barbers.find(isPerf) || {}).name || 'أحمد', clientName: 'اسم العميل', paymentMethod: 'vodafone', subtotal: 250, discount: 25, total: 225, cashierName: currentUser ? currentUser.displayName : 'المدير', notes: 'ملاحظة تجريبية', items: [{ name: 'قص شعر', price: 150, qty: 1 }, { name: 'حلاقة دقن', price: 100, qty: 1 }] };
            const pv = document.getElementById('inv-logo-prev'); if (pv) pv.src = invLogoData || 'receipt-logo.webp';
            el.style.width = (S.paper === '58' ? 58 : 80) + 'mm';
            el.style.maxWidth = '100%';
            el.innerHTML = buildReceiptHtml(sample, S);
        }
        // حفظة واحدة موحّدة: بتاخد بيانات الصالون (الاسم/العنوان/التليفون...) وإعدادات شكل الفاتورة مع بعض، عشان مفيش تكرار ولا حاجة تتفوت لو عدّلت في القسمين مع بعض
        function saveSalonAndInvoiceSettings(e) {
            if (e) e.preventDefault();
            if (!currentUser?.permissions?.settings) { showToast('غير مصرح لك', 'error'); return; }
            applySalonFields();
            appState.invoiceSettings = readInvForm();
            applyPaper(appState.invoiceSettings);
            logAudit('تعديل بيانات الصالون والفاتورة');
            saveState(); renderSettings(); showToast('تم حفظ الإعدادات');
        }
        function resetInvoiceSettings() {
            askConfirm('ترجّع شكل الفاتورة للإعدادات الأصلية؟', () => {
                appState.invoiceSettings = JSON.parse(JSON.stringify(DEFAULT_INV_SET));
                logAudit('رجوع إعدادات الفاتورة للشكل الأصلي');
                saveState(); renderSettings(); showToast('تم الرجوع للشكل الأصلي');
            }, 'رجّع');
        }

        function onInvLogoFile(e) {
            const f = e.target.files[0]; if (!f) return;
            const img = new Image(), url = URL.createObjectURL(f);
            img.onload = () => {
                const W = Math.min(480, img.width), H = Math.round(img.height * W / img.width);
                const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
                x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0, W, H);
                const d = x.getImageData(0, 0, W, H), p = d.data;
                for (let i = 0; i < p.length; i += 4) {
                    const lum = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
                    p[i] = p[i + 1] = p[i + 2] = 0; p[i + 3] = Math.round(Math.max(0, Math.min(1, (215 - lum) / 95)) * 255);
                }
                x.putImageData(d, 0, 0); invLogoData = c.toDataURL('image/png'); URL.revokeObjectURL(url); updateInvPreview();
                showToast('تم تجهيز اللوجو. اضغط حفظ تعديلات الفاتورة');
            };
            img.onerror = () => showToast('الصورة مش مقروءة', 'error');
            img.src = url; e.target.value = '';
        }
        function clearInvLogo() { invLogoData = ''; updateInvPreview(); }
