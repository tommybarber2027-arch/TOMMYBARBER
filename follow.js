// follow.js — متابعة تقارير بين صالونات مستقلة: كل صالون حسابه وبياناته منفصلة تمامًا زي ما كانت،
// وده بيضيف بس رابط اختياري: كود دعوة بيطلعه صاحب الصالون، أي صالون تاني يدخل الكود عنده يشوف تقرير اليوم (تفصيلي: إيراد وفواتير وحضور وأسعار خدمات ومنتجات)،
// وأي طرف يقدر يلغي الربط في أي وقت. وفيه كمان: إرسال الخدمات والمنتجات (الكتالوج) لصالون تاني بنفس الكود، وهو اللي يقرر يستبدل كتالوجه بالكامل ولا يدمج الجديد بس.
// منفصل تمامًا عن core.js ومايلمسش appState ولا الـ sync الأساسي خالص (غير لما صاحب الصالون نفسه يختار يطبّق عرض كتالوج واصله).
(function () {
    'use strict';
    const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // من غير حروف بتتلخبط زي O/0 و I/1
    function genCode(len) {
        len = len || 8; let s = '';
        try {
            const arr = new Uint32Array(len); crypto.getRandomValues(arr);
            for (let i = 0; i < len; i++) s += ALPHA[arr[i] % ALPHA.length];
        } catch (e) { for (let i = 0; i < len; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)]; }
        return s;
    }
    // ملحوظة مهمة: ما بنستخدمش window.getSalonUid() هنا، لأنها بترجع null لحساب فادي الأساسي (salon@tommy.com)
    // اللي بيتزامن على مسار قديم مشترك (tommy_barber_v8) مش على مسار salons/<uid> الخاص بكل صالون جديد.
    // المتابعة دي مبنية على auth.uid مباشرة في قواعد الحماية (مش على مسار المزامنة)، فأي حساب مسجّل دخول،
    // حتى حساب فادي الأساسي، لازم يقدر يستخدمها عادي.
    function myUid() { try { const u = firebase.auth().currentUser; return (u && u.uid) || null; } catch (e) { return null; } }
    function fdb() { return firebase.database(); }
    const PROD_CAT_FALLBACK = 'cat_products';
    function prodCatId() { try { return (typeof PROD_CAT !== 'undefined' && PROD_CAT) || PROD_CAT_FALLBACK; } catch (e) { return PROD_CAT_FALLBACK; } }

    // ---- كود الدعوة بتاع صالوني (عشان صالون تاني يتابع تقاريري أو يستقبل كتالوجي) ----
    // الكود متخزن في localStorage باسم فيه الـ uid، عشان لو جهاز واحد اتستخدم لأكتر من صالون (دخول وخروج)،
    // كود صالون تاني ما يظهرش غلط هنا.
    window.flMyCode = function () { try { const uid = myUid(); return uid ? (localStorage.getItem('tb_follow_code_' + uid) || '') : ''; } catch (e) { return ''; } };
    function writeNewCode(oldCode, cb) {
        const uid = myUid(); if (!uid) { cb && cb(null); return; }
        const code = genCode(8);
        const up = {};
        up['follow_codes/' + code] = { uid: uid, createdAt: Date.now() };
        if (oldCode && oldCode !== code) up['follow_codes/' + oldCode] = null; // إلغاء الكود القديم فورًا عشان محدش يقدر يستخدمه تاني
        fdb().ref().update(up).then(() => {
            try { localStorage.setItem('tb_follow_code_' + uid, code); } catch (e) { }
            cb && cb(code);
        }).catch(() => cb && cb(null));
    }
    window.flEnsureCode = function (cb) {
        const uid = myUid(); const c = window.flMyCode();
        if (!c || !uid) { writeNewCode(null, cb); return; }
        // اتأكد إن الكود المحفوظ محلي فعلاً بتاع الصالون ده (مش باقي من جلسة صالون تاني على نفس الجهاز)
        fdb().ref('follow_codes/' + c).once('value').then(sn => {
            const d = sn.val();
            if (d && d.uid === uid) { cb && cb(c); } else { writeNewCode(null, cb); }
        }).catch(() => { cb && cb(c); });
    };
    window.flRegenCode = function (cb) { writeNewCode(window.flMyCode(), cb); };

    // ---- أتابع صالون تاني بكوده (قراءة تقرير اليوم التفصيلي) ----
    window.flFollowByCode = function (code, label, cb) {
        const uid = myUid(); code = String(code || '').trim().toUpperCase(); label = String(label || '').trim().slice(0, 60);
        if (!uid) return cb && cb('لازم تكون داخل بحسابك الأول');
        if (!code) return cb && cb('اكتب الكود');
        if (!label) return cb && cb('اكتب اسم للصالون ده عشان تعرفه');
        fdb().ref('follow_codes/' + code).once('value').then(sn => {
            const d = sn.val();
            if (!d || !d.uid) return cb && cb('الكود ده مش موجود');
            if (d.uid === uid) return cb && cb('ده كود صالونك انت');
            const myName = (typeof appState !== 'undefined' && appState && appState.salonInfo && appState.salonInfo.name) || '';
            const at = Date.now(), up = {};
            up['follows/' + uid + '/' + d.uid] = { name: label, addedAt: at }; // الاسم اللي أنا سميته بيه عندي
            up['followers/' + d.uid + '/' + uid] = { code: code, name: myName || label, addedAt: at }; // اسم صالوني الحقيقي، عشان صاحب الصالون التاني يعرف مين بيتابعه فعلاً
            fdb().ref().update(up).then(() => cb && cb(null)).catch(err => {
                try { console.error('[follow] flFollowByCode update failed', { code: err && err.code, message: err && err.message, up }); } catch (e) { }
                cb && cb('الكود ده قديم أو مش صحيح' + ((err && err.code) ? (' (' + err.code + ')') : ''));
            });
        }).catch(() => cb && cb('تعذر الاتصال بالسحابة'));
    };
    // إلغاء المتابعة من ناحيتي (بيشيل الاتنين: قايمتي وصلاحية القراءة عنده)
    window.flUnfollow = function (buid, cb) {
        const uid = myUid(); if (!uid) return cb && cb('خطأ');
        const up = {}; up['follows/' + uid + '/' + buid] = null; up['followers/' + buid + '/' + uid] = null;
        fdb().ref().update(up).then(() => cb && cb(null)).catch(() => cb && cb('فشل فك الربط'));
    };
    // صاحب الصالون يشيل متابِع عنده (يقفل عليه القراءة فورًا)
    window.flRemoveFollower = function (auid, cb) {
        const uid = myUid(); if (!uid) return cb && cb('خطأ');
        fdb().ref('followers/' + uid + '/' + auid).remove().then(() => cb && cb(null)).catch(() => cb && cb('فشل'));
    };
    // ملحوظة: .once() مش .on() عشان دي بتتنادى كل ما حد يفتح التاب، ولو كانت .on() كانت هتفضل تراكم مستمعين (listeners) من غير ما تتقفل خالص
    window.flListFollows = function (cb) { const uid = myUid(); if (!uid) { cb && cb({}); return; } fdb().ref('follows/' + uid).once('value').then(sn => cb && cb(sn.val() || {})).catch(() => cb && cb({})); };
    window.flListFollowers = function (cb) { const uid = myUid(); if (!uid) { cb && cb({}); return; } fdb().ref('followers/' + uid).once('value').then(sn => cb && cb(sn.val() || {})).catch(() => cb && cb({})); };
    window.flGetReport = function (buid, cb) { fdb().ref('salon_reports/' + buid).once('value').then(sn => cb && cb(sn.val(), false)).catch(() => cb && cb(null, true)); }; // denied=true لما القراءة نفسها ترفض (يعني صاحب الصالون قفل المتابعة)

    // ---- كتابة تقرير اليوم بتاعي (ملخص تفصيلي: إيراد، فواتير، حضور/غياب/إجازة لكل موظف، أسعار الخدمات، حالة المنتجات — مش بياناتي الحساسة زي أسماء العملاء أو أرقام تليفونات الموظفين أو رواتبهم) ----
    // بنستخدم بالظبط نفس تعريف "اليوم" واللي الصالون نفسه شايفه في تقاريره (getTodayISO: يوم الشغل بيبدأ 5 الصبح مش نص الليل)
    let pending = false;
    function buildStaffSummary(ds) {
        try {
            const att = (appState.attendanceRecords || {})[ds] || {};
            return (appState.barbers || []).filter(b => b && b.att !== false).map(b => {
                const rec = att[b.id];
                let roleLbl = b.role || '';
                try { if (typeof roleLabel === 'function') roleLbl = roleLabel(b.role) || roleLbl; } catch (e) { }
                return {
                    name: b.name || '', role: roleLbl, status: (rec && rec.status) || 'none', checkIn: (rec && rec.checkIn) || null, checkOut: (rec && rec.checkOut) || null,
                    payType: b.payType || '', baseSalary: Number(b.baseSalary) || 0, commissionPct: Number(b.commissionPct) || 0, skinPct: Number(b.skinPct) || 0
                };
            });
        } catch (e) { return []; }
    }
    // ملخص مالي بسيط عن اليوم: مصروفات وسلف اليوم، وفلوس الدرج والخزنة دلوقتي.
    // بنقرأ بس (curShift/lastClosedShift/vaultBalance)، وما بنعملش ensureShift() خالص عشان ما ننشئش شيفت جديد من غير قصد مجرد إننا بنكتب تقرير.
    function buildFinanceSummary(ds) {
        try {
            const expensesToday = (appState.finExpenses || []).filter(x => x && x.date === ds).reduce((t, x) => t + (Number(x.amount) || 0), 0);
            const advancesToday = (appState.finAdv || []).filter(x => x && x.date === ds).reduce((t, x) => t + (Number(x.amount) || 0), 0);
            const commWithdrawalsToday = (appState.commWithdrawals || []).filter(x => x && x.date === ds).reduce((t, x) => t + (Number(x.amount) || 0), 0);
            let drawerCash = 0;
            try {
                if (typeof curShift === 'function' && typeof shiftStats === 'function') {
                    const s = curShift();
                    if (s) drawerCash = shiftStats(s).expected || 0;
                    else if (typeof lastClosedShift === 'function') { const ls = lastClosedShift(); if (ls) drawerCash = Number(ls.leave || 0); }
                }
            } catch (e) { }
            let vaultCash = 0;
            try { if (typeof vaultBalance === 'function') vaultCash = vaultBalance() || 0; } catch (e) { }
            return { expensesToday: expensesToday, advancesToday: advancesToday, commWithdrawalsToday: commWithdrawalsToday, drawerCash: drawerCash, vaultCash: vaultCash };
        } catch (e) { return {}; }
    }
    function buildServicesSummary() {
        try {
            return (appState.catalog || []).filter(s => s && !s.hidden).map(s => ({ name: s.name || '', price: Number(s.price) || 0 }));
        } catch (e) { return []; }
    }
    function buildProductsSummary(ds) {
        try {
            const soldToday = {};
            (appState.invoices || []).forEach(inv => {
                if (!inv || inv.deleted || inv.date !== ds) return;
                (inv.items || []).forEach(it => { if (it && it.kind === 'product' && it.itemId) soldToday[it.itemId] = (soldToday[it.itemId] || 0) + (Number(it.qty) || 0); });
            });
            return (appState.products || []).map(p => ({ name: p.name || '', price: Number(p.price) || 0, stockLeft: (typeof stockOf === 'function') ? stockOf(p.id) : null, soldToday: soldToday[p.id] || 0 }));
        } catch (e) { return []; }
    }
    function writeReportNow() {
        try {
            const uid = myUid();
            if (!uid || typeof appState === 'undefined' || !appState) return;
            if (typeof cloudSynced !== 'undefined' && !cloudSynced) return; // لسه ما وصلش آخر تحديث من السحابة؛ ما نكتبش تقرير ناقص/فاضي فوق الحقيقي
            const ds = (typeof getTodayISO === 'function') ? getTodayISO() : null; if (!ds) return;
            const invs = (appState.invoices || []).filter(x => x && !x.deleted && x.date === ds);
            const revenue = invs.reduce((t, x) => t + (Number(x.total) || 0), 0);
            const att = (appState.attendanceRecords || {})[ds] || {};
            let present = 0, absent = 0, leave = 0;
            Object.keys(att).forEach(k => { const st = att[k] && att[k].status; if (st === 'present') present++; else if (st === 'absent') absent++; else if (st === 'leave') leave++; });
            const rep = {
                date: ds, revenue: revenue, invoiceCount: invs.length, present: present, absent: absent, leave: leave,
                name: (appState.salonInfo && appState.salonInfo.name) || '', _ts: Date.now(),
                staff: buildStaffSummary(ds), services: buildServicesSummary(), products: buildProductsSummary(ds), finance: buildFinanceSummary(ds)
            };
            firebase.database().ref('salon_reports/' + uid).set(rep).catch(() => { });
        } catch (e) { }
    }
    window.flTouchReport = function () { if (pending) return; pending = true; setTimeout(() => { pending = false; writeReportNow(); }, 3000); };
    setInterval(() => { try { if (myUid()) writeReportNow(); } catch (e) { } }, 120000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { try { window.flTouchReport(); } catch (e) { } } });

    // ---- إرسال الخدمات والمنتجات (الكتالوج) لصالون تاني بنفس الكود ----
    // المرسل بيحط عرض في صندوق المستقبل (catalog_offers/<uid المستقبل>/<uid المرسل>)، وصاحب الصالون المستقبل هو اللي يقرر:
    // يستبدل كتالوجه بالكامل، أو يدمج (يضيف الجديد بس من غير ما يلمس الموجود)، أو يتجاهل العرض خالص.
    window.flSendCatalog = function (code, cb) {
        const uid = myUid(); code = String(code || '').trim().toUpperCase();
        if (!uid) return cb && cb('لازم تكون داخل بحسابك الأول');
        if (!code) return cb && cb('اكتب الكود');
        if (typeof appState === 'undefined' || !appState) return cb && cb('البرنامج لسه مش جاهز');
        fdb().ref('follow_codes/' + code).once('value').then(sn => {
            const d = sn.val();
            if (!d || !d.uid) return cb && cb('الكود ده مش موجود');
            if (d.uid === uid) return cb && cb('ده كود صالونك انت');
            const myName = (appState.salonInfo && appState.salonInfo.name) || 'صالون';
            const pCat = prodCatId();
            const categories = (appState.categories || []).filter(c => c && c.id !== pCat).map(c => ({ id: c.id, name: c.name, icon: c.icon || 'fa-scissors' }));
            const services = (appState.catalog || []).filter(s => s && !s.hidden).map(s => ({ id: s.id, category: s.category, name: s.name, price: Number(s.price) || 0, noComm: !!s.noComm, commPct: s.commPct || 0, icon: s.icon || 'fa-scissors' }));
            const products = (appState.products || []).map(p => ({ id: p.id, name: p.name, price: Number(p.price) || 0, cost: Number(p.cost) || 0, minStock: p.minStock || 0, commPct: p.commPct || 0, barcode: p.barcode || '', icon: p.icon || 'fa-bottle-droplet' }));
            const payload = { fromName: myName, sentAt: Date.now(), code: code, categories: categories, services: services, products: products };
            fdb().ref('catalog_offers/' + d.uid + '/' + uid).set(payload).then(() => cb && cb(null)).catch(err => {
                cb && cb('تعذر الإرسال' + ((err && err.code) ? (' (' + err.code + ')') : ''));
            });
        }).catch(() => cb && cb('تعذر الاتصال بالسحابة'));
    };
    window.flListCatalogOffers = function (cb) {
        const uid = myUid(); if (!uid) { cb && cb({}); return; }
        fdb().ref('catalog_offers/' + uid).once('value').then(sn => cb && cb(sn.val() || {})).catch(() => cb && cb({}));
    };
    window.flDismissCatalogOffer = function (fromUid, cb) {
        const uid = myUid(); if (!uid) return cb && cb('خطأ');
        fdb().ref('catalog_offers/' + uid + '/' + fromUid).remove().then(() => cb && cb(null)).catch(() => cb && cb('فشل'));
    };
    // mode: 'replace' (يمسح القديم كله ويحط الجديد) أو 'merge' (يضيف الجديد بس بالاسم، من غير ما يلمس أي حاجة موجودة)
    window.flApplyCatalogOffer = function (fromUid, mode, cb) {
        try {
            if (typeof appState === 'undefined' || !appState) return cb && cb('خطأ');
            const uid = myUid(); if (!uid) return cb && cb('خطأ');
            fdb().ref('catalog_offers/' + uid + '/' + fromUid).once('value').then(sn => {
                const off = sn.val();
                if (!off) { cb && cb('العرض ده مش موجود (ممكن يكون اتلغى أو اتطبق قبل كده)'); return; }
                const incomingCats = off.categories || [], incomingSvcs = off.services || [], incomingPrds = off.products || [];
                const pCat = prodCatId();
                appState.categories = appState.categories || []; appState.catalog = appState.catalog || []; appState.products = appState.products || [];
                if (mode === 'replace') {
                    const keepProdCat = appState.categories.find(c => c.id === pCat);
                    appState.categories = incomingCats.map(c => ({ ...c }));
                    if (!appState.categories.some(c => c.id === pCat)) appState.categories.push(keepProdCat || { id: pCat, name: 'منتجات', icon: 'fa-box' });
                    appState.catalog = incomingSvcs.map(s => ({ ...s }));
                    appState.products = incomingPrds.map(p => ({ ...p }));
                } else {
                    incomingCats.forEach(c => { if (c && c.id && !appState.categories.some(x => x.id === c.id)) appState.categories.push({ ...c }); });
                    incomingSvcs.forEach(s => {
                        if (!s || !s.name) return; if (appState.catalog.some(x => x.name === s.name)) return;
                        let id = s.id || ('s-' + Date.now().toString(36)); while (appState.catalog.some(x => x.id === id)) id = id + '_' + Date.now().toString(36);
                        appState.catalog.push({ ...s, id });
                    });
                    incomingPrds.forEach(p => {
                        if (!p || !p.name) return; if (appState.products.some(x => x.name === p.name)) return;
                        let id = p.id || ('prd-' + Date.now().toString(36)); while (appState.products.some(x => x.id === id)) id = id + '_' + Date.now().toString(36);
                        appState.products.push({ ...p, id });
                    });
                }
                try { if (typeof saveState === 'function') saveState(); } catch (e) { }
                try { if (typeof renderAll === 'function') renderAll(); } catch (e) { }
                fdb().ref('catalog_offers/' + uid + '/' + fromUid).remove().catch(() => { });
                cb && cb(null);
            }).catch(() => cb && cb('تعذر القراءة'));
        } catch (e) { cb && cb('خطأ غير متوقع'); }
    };

    // ===================== الواجهة: تاب "🏢 الفروع" في التقارير =====================
    // ملحوظة: فيه esc() تانية في ui.js بتعمل حاجة مختلفة خالص (regex-escape مش HTML-escape)،
    // فعشان ما نتصادمش معاها بنعمل نسخة خاصة بينا هنا.
    function flEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    function flFmt(n) { return (Number(n) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
    function flCard(label, val) { return '<div class="bg-darkbg border border-bordergold rounded-xl p-3 text-center"><div class="text-[11px] text-gray-400">' + label + '</div><div class="text-lg font-black text-gold mt-1">' + val + '</div></div>'; }
    const FL_ST_LABEL = { present: 'حاضر', absent: 'غايب', leave: 'إجازة', none: 'لسه ما سجّلش' };
    const FL_ST_ICON = { present: '✅', absent: '❌', leave: '🏖️', none: '○' };
    const FL_ST_TXTCLASS = { present: 'text-emerald-300', absent: 'text-red-300', leave: 'text-sky-300', none: 'text-gray-500' };
    const FL_PAY_LABEL = { salary: 'راتب ثابت', commission: 'عمولة', rent: 'إيجار كرسي', none: 'بدون' };
    function flPayLine(s) {
        const parts = [];
        if (s.payType === 'salary' || s.payType === 'commission') { if (s.baseSalary) parts.push('راتب ' + flFmt(s.baseSalary)); if (s.commissionPct) parts.push('عمولة ' + s.commissionPct + '%'); }
        if (s.skinPct) parts.push('بشرة ' + s.skinPct + '%');
        return parts.length ? parts.join(' · ') : (FL_PAY_LABEL[s.payType] || '—');
    }
    function flStaffRow(s) {
        const st = s.status || 'none';
        const inT = s.checkIn ? flEsc(s.checkIn) : '—';
        const outT = s.checkOut ? flEsc(s.checkOut) : '—';
        return '<tr class="border-b border-bordergold/30 last:border-0">'
            + '<td class="py-1.5 pr-2"><span class="font-bold text-white text-[11px]">' + flEsc(s.name) + '</span>' + (s.role ? ('<div class="text-[10px] text-gray-500">' + flEsc(s.role) + '</div>') : '') + '</td>'
            + '<td class="py-1.5 text-center whitespace-nowrap"><span class="' + (FL_ST_TXTCLASS[st] || FL_ST_TXTCLASS.none) + ' font-black text-[11px]">' + (FL_ST_ICON[st] || '○') + ' ' + (FL_ST_LABEL[st] || st) + '</span></td>'
            + '<td class="py-1.5 text-center text-[11px] text-gray-300" dir="ltr">' + inT + '</td>'
            + '<td class="py-1.5 text-center text-[11px] text-gray-300" dir="ltr">' + outT + '</td>'
            + '<td class="py-1.5 text-center text-[10px] text-gray-400">' + flEsc(flPayLine(s)) + '</td>'
            + '</tr>';
    }
    function flReportBody(rep, denied) {
        if (denied) return '<p class="text-amber-300 text-xs">🔒 أغلق صاحب هذا الصالون المتابعة، ولن تتمكن من رؤية تقريره بعد الآن.</p>';
        if (!rep) return '<p class="text-gray-500 text-xs">لم يصل أي تقرير من هذا الصالون بعد (يجب أن يُفتح البرنامج لديه مرة واحدة على الأقل اليوم).</p>';
        const ds = (typeof getTodayISO === 'function') ? getTodayISO() : '';
        const old = !!ds && rep.date !== ds;
        const staff = Array.isArray(rep.staff) ? rep.staff : null;
        const services = Array.isArray(rep.services) ? rep.services : null;
        const products = Array.isArray(rep.products) ? rep.products : null;
        const fin = (rep.finance && typeof rep.finance === 'object') ? rep.finance : null;
        let html = (old ? '<p class="text-amber-300 text-[11px] mb-2">⚠️ آخر تقرير وصل بتاريخ ' + flEsc(rep.date || '') + ' (ليس اليوم)</p>' : '')
            + '<div class="grid grid-cols-3 gap-2">' + flCard('الإيراد', flFmt(rep.revenue) + ' ج') + flCard('عدد الفواتير', flFmt(rep.invoiceCount)) + flCard('حاضر/غائب/إجازة', flFmt(rep.present) + '/' + flFmt(rep.absent) + '/' + flFmt(rep.leave)) + '</div>';
        if (fin) {
            html += '<div class="grid grid-cols-2 gap-2 mt-2">' + flCard('فلوس الدرج الآن', flFmt(fin.drawerCash) + ' ج') + flCard('فلوس الخزنة', flFmt(fin.vaultCash) + ' ج') + flCard('مصروفات اليوم', flFmt(fin.expensesToday) + ' ج') + flCard('سلف ومرتبات اليوم', flFmt(fin.advancesToday) + ' ج') + (Number(fin.commWithdrawalsToday) > 0 ? flCard('سحب عمولة اليوم', flFmt(fin.commWithdrawalsToday) + ' ج') : '') + '</div>';
        }
        if (staff && staff.length) {
            html += '<div class="mt-3"><h3 class="text-[12px] text-gold font-black mb-1.5">👥 حضور وانصراف الموظفين (' + staff.length + ')</h3>'
                + '<div class="overflow-x-auto"><table class="w-full text-right"><thead><tr class="text-[10px] text-gray-500 border-b border-bordergold/40">'
                + '<th class="py-1 pr-2 font-bold">الاسم</th><th class="py-1 text-center font-bold">الحالة</th><th class="py-1 text-center font-bold">الدخول</th><th class="py-1 text-center font-bold">الانصراف</th><th class="py-1 text-center font-bold">الراتب/العمولة</th>'
                + '</tr></thead><tbody>' + staff.map(flStaffRow).join('') + '</tbody></table></div></div>';
        }
        if (services && services.length) {
            html += '<details class="mt-2"><summary class="text-[11px] text-gold font-bold cursor-pointer select-none">💈 أسعار الخدمات (' + services.length + ')</summary><div class="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-1.5">'
                + services.map(s => '<div class="flex items-center justify-between text-[11px] bg-darkbg border border-bordergold rounded-lg px-2 py-1"><span class="text-gray-300">' + flEsc(s.name) + '</span><span class="font-black text-gold">' + flFmt(s.price) + '</span></div>').join('') + '</div></details>';
        }
        if (products && products.length) {
            html += '<details class="mt-2"><summary class="text-[11px] text-gold font-bold cursor-pointer select-none">🧴 المنتجات (' + products.length + ')</summary><div class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">'
                + products.map(p => '<div class="flex items-center justify-between text-[11px] bg-darkbg border border-bordergold rounded-lg px-2 py-1"><span class="text-gray-300">' + flEsc(p.name) + '</span><span class="text-gray-400">متبقي ' + flFmt(p.stockLeft) + ' · اتباع النهاردة ' + flFmt(p.soldToday) + '</span></div>').join('') + '</div></details>';
        }
        return html;
    }
    function flRenderFollows(root) {
        window.flListFollows(follows => {
            const ids = Object.keys(follows || {});
            const wrap = root.querySelector('#fl-follows-list'); if (!wrap) return;
            if (!ids.length) { wrap.innerHTML = '<p class="text-gray-500 text-xs">لسه مش متابع أي صالون تاني.</p>'; return; }
            wrap.innerHTML = ids.map(uid => {
                const f = follows[uid];
                return '<div class="bg-panelbg border border-bordergold rounded-2xl p-3 space-y-2" data-fl-uid="' + uid + '">'
                    + '<div class="flex items-center justify-between"><b class="text-white text-sm">' + flEsc(f.name || uid) + '</b><button class="text-red-400 text-[11px] font-bold" data-fl-unfollow="' + uid + '">إلغاء المتابعة</button></div>'
                    + '<div data-fl-report="' + uid + '"><p class="text-gray-500 text-xs">جاري التحميل...</p></div>'
                    + '</div>';
            }).join('');
            ids.forEach(uid => {
                window.flGetReport(uid, (rep, denied) => { const el = wrap.querySelector('[data-fl-report="' + uid + '"]'); if (el) el.innerHTML = flReportBody(rep, denied); });
            });
            wrap.querySelectorAll('[data-fl-unfollow]').forEach(b => b.onclick = () => {
                if (!confirm('تاكيد إلغاء متابعة الصالون ده؟')) return;
                window.flUnfollow(b.dataset.flUnfollow, err => { if (err) { showToast(err, 'error'); return; } showToast('اتلغت المتابعة'); flRenderFollows(root); });
            });
        });
    }
    function flRenderFollowers(root) {
        window.flListFollowers(followers => {
            const ids = Object.keys(followers || {});
            const wrap = root.querySelector('#fl-followers-list'); if (!wrap) return;
            wrap.innerHTML = ids.length ? ids.map(uid => {
                const f = followers[uid];
                return '<div class="flex items-center justify-between bg-darkbg border border-bordergold rounded-xl px-3 py-2"><span class="text-xs text-gray-300">' + flEsc(f.name || uid) + '</span><button class="text-red-400 text-[11px] font-bold" data-fl-remove="' + uid + '">قفل المتابعة</button></div>';
            }).join('') : '<p class="text-gray-500 text-xs">محدش بيتابعك دلوقتي.</p>';
            wrap.querySelectorAll('[data-fl-remove]').forEach(b => b.onclick = () => {
                if (!confirm('تاكيد قفل متابعة الصالون ده لتقاريرك؟')) return;
                window.flRemoveFollower(b.dataset.flRemove, err => { if (err) { showToast(err, 'error'); return; } showToast('اتقفلت المتابعة'); flRenderFollowers(root); });
            });
        });
    }
    function flRenderCatalogOffers(root) {
        window.flListCatalogOffers(offers => {
            const ids = Object.keys(offers || {});
            const wrap = root.querySelector('#fl-offers-list'); if (!wrap) return;
            if (!ids.length) { wrap.innerHTML = '<p class="text-gray-500 text-xs">لا توجد عروض كتالوج وصلتك حاليًا.</p>'; return; }
            wrap.innerHTML = ids.map(fromUid => {
                const o = offers[fromUid] || {};
                const nSvc = Array.isArray(o.services) ? o.services.length : 0, nPrd = Array.isArray(o.products) ? o.products.length : 0;
                return '<div class="bg-panelbg border border-bordergold rounded-2xl p-3 space-y-2" data-fl-offer="' + fromUid + '">'
                    + '<div class="text-xs text-gray-300"><b class="text-white">' + flEsc(o.fromName || 'صالون') + '</b> بعتلك <b class="text-gold">' + nSvc + '</b> خدمة و<b class="text-gold">' + nPrd + '</b> منتج</div>'
                    + '<div class="flex flex-wrap gap-2">'
                    + '<button class="bg-gold text-black text-[11px] font-black rounded-lg px-2.5 py-1.5" data-fl-apply="replace">استبدال الكل</button>'
                    + '<button class="border border-bordergold text-gray-200 text-[11px] font-bold rounded-lg px-2.5 py-1.5" data-fl-apply="merge">دمج (إضافة الجديد بس)</button>'
                    + '<button class="text-red-400 text-[11px] font-bold rounded-lg px-2.5 py-1.5" data-fl-apply="dismiss">تجاهل</button>'
                    + '</div></div>';
            }).join('');
            wrap.querySelectorAll('[data-fl-offer]').forEach(card => {
                const fromUid = card.dataset.flOffer;
                card.querySelectorAll('[data-fl-apply]').forEach(b => b.onclick = () => {
                    const mode = b.dataset.flApply;
                    if (mode === 'dismiss') {
                        if (!confirm('تجاهل العرض ده؟')) return;
                        window.flDismissCatalogOffer(fromUid, err => { if (err) { showToast(err, 'error'); return; } showToast('اتجاهل العرض'); flRenderCatalogOffers(root); });
                        return;
                    }
                    const msg = mode === 'replace' ? 'هيتم مسح كل خدماتك ومنتجاتك الحالية واستبدالها بالكامل باللي واصل. متأكد؟' : 'هيتم إضافة أي خدمة أو منتج جديد بالاسم بس، من غير ما تتلمس أي حاجة عندك. تكمل؟';
                    if (!confirm(msg)) return;
                    window.flApplyCatalogOffer(fromUid, mode, err => {
                        if (err) { showToast(err, 'error'); return; }
                        showToast(mode === 'replace' ? 'تم استبدال الكتالوج' : 'تم دمج الجديد');
                        flRenderCatalogOffers(root);
                    });
                });
            });
        });
    }
    window.renderFollowedReport = function () {
        const v = document.getElementById('rep-tab-followed'); if (!v) return;
        v.innerHTML = '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3">'
            + '<h2 class="text-base font-black text-white">🔑 كود المتابعة بتاعي</h2>'
            + '<p class="text-gray-400 text-xs leading-relaxed">ادّي الكود ده لصاحب أي صالون عايز يتابع تقرير اليوم بتاعك (قراءة بس، تقدر تقفلها إمتى ما عايز)، أو عايز تبعتله خدماتك ومنتجاتك.</p>'
            + '<div class="flex items-center gap-2"><span id="fl-mycode" class="bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-gold font-black tracking-widest" dir="ltr">...</span><button id="fl-copy" class="bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-xs font-bold text-gray-300">نسخ</button><button id="fl-regen" class="bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-xs font-bold text-gray-300">كود جديد</button></div>'
            + '</div>'
            + '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3">'
            + '<h2 class="text-base font-black text-white">➕ تابع صالون تاني</h2>'
            + '<div class="grid grid-cols-1 sm:grid-cols-3 gap-2">'
            + '<input id="fl-add-code" dir="ltr" placeholder="الكود" class="bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white text-sm sm:col-span-1">'
            + '<input id="fl-add-name" placeholder="اسمه عندك (مثلاً: فرع المعادي)" class="bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white text-sm sm:col-span-1">'
            + '<button id="fl-add-go" class="bg-gold text-black font-black rounded-xl px-3 py-2 text-sm sm:col-span-1">إضافة</button>'
            + '</div><p id="fl-add-err" class="text-red-400 text-xs"></p>'
            + '</div>'
            + '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3"><h2 class="text-base font-black text-white">📊 الصالونات اللي بتتابعها</h2><div id="fl-follows-list" class="space-y-2"><p class="text-gray-500 text-xs">جاري التحميل...</p></div></div>'
            + '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3"><h2 class="text-base font-black text-white">👀 مين بيتابعك</h2><div id="fl-followers-list" class="space-y-2"><p class="text-gray-500 text-xs">جاري التحميل...</p></div></div>'
            + '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3">'
            + '<h2 class="text-base font-black text-white">📦 إرسال الخدمات والمنتجات لصالون تاني</h2>'
            + '<p class="text-gray-400 text-xs leading-relaxed">اكتب كود صالون تاني (كوده هو بتاعه، تاخده منه زي ما واخد كود المتابعة) وهتبعتله كل خدماتك الظاهرة ومنتجاتك بأسعارها. هو اللي هيختار عنده: يستبدل كتالوجه بالكامل، أو يدمج الجديد بس.</p>'
            + '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">'
            + '<input id="fl-send-code" dir="ltr" placeholder="كود الصالون المستقبل" class="bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white text-sm">'
            + '<button id="fl-send-go" class="bg-gold text-black font-black rounded-xl px-3 py-2 text-sm">إرسال</button>'
            + '</div><p id="fl-send-err" class="text-red-400 text-xs"></p>'
            + '</div>'
            + '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3"><h2 class="text-base font-black text-white">📥 عروض وصلتلك</h2><div id="fl-offers-list" class="space-y-2"><p class="text-gray-500 text-xs">جاري التحميل...</p></div></div>';
        window.flEnsureCode(code => { const el = v.querySelector('#fl-mycode'); if (el) el.textContent = code || '—'; });
        const copyBtn = v.querySelector('#fl-copy'); if (copyBtn) copyBtn.onclick = () => { const c = window.flMyCode(); if (c && navigator.clipboard) navigator.clipboard.writeText(c).then(() => showToast('اتنسخ')).catch(() => { }); };
        const regenBtn = v.querySelector('#fl-regen'); if (regenBtn) regenBtn.onclick = () => { if (!confirm('هيتعمل كود جديد والقديم يبطل. لو حد متابعك بالكود القديم هيفضل متابع عادي، بس محدش هيقدر يستخدم الكود القديم تاني. تكمل؟')) return; window.flRegenCode(code => { const el = v.querySelector('#fl-mycode'); if (el) el.textContent = code || '—'; showToast('اتعمل كود جديد'); }); };
        const addGo = v.querySelector('#fl-add-go'); if (addGo) addGo.onclick = () => {
            const code = v.querySelector('#fl-add-code').value, name = v.querySelector('#fl-add-name').value, errEl = v.querySelector('#fl-add-err');
            errEl.textContent = '';
            window.flFollowByCode(code, name, err => {
                if (err) { errEl.textContent = err; return; }
                v.querySelector('#fl-add-code').value = ''; v.querySelector('#fl-add-name').value = '';
                showToast('تمت الإضافة'); flRenderFollows(v);
            });
        };
        const sendGo = v.querySelector('#fl-send-go'); if (sendGo) sendGo.onclick = () => {
            const code = v.querySelector('#fl-send-code').value, errEl = v.querySelector('#fl-send-err');
            errEl.textContent = '';
            if (!confirm('هتبعت كل خدماتك الظاهرة ومنتجاتك بأسعارها للصالون بتاع الكود ده. متأكد؟')) return;
            window.flSendCatalog(code, err => {
                if (err) { errEl.textContent = err; return; }
                v.querySelector('#fl-send-code').value = '';
                showToast('اتبعت بنجاح');
            });
        };
        flRenderFollows(v); flRenderFollowers(v); flRenderCatalogOffers(v);
    };
})();
