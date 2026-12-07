// follow.js — متابعة تقارير بين صالونات مستقلة: كل صالون حسابه وبياناته منفصلة تمامًا زي ما كانت،
// وده بيضيف بس رابط اختياري: كود دعوة بيطلعه صاحب الصالون، أي صالون تاني يدخل الكود عنده يشوف تقرير اليوم بس (قراءة فقط، مفيش تحكم خالص)،
// وأي طرف يقدر يلغي الربط في أي وقت. منفصل تمامًا عن core.js ومايلمسش appState ولا الـ sync الأساسي خالص.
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

    // ---- كود الدعوة بتاع صالوني (عشان صالون تاني يتابع تقاريري) ----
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

    // ---- أتابع صالون تاني بكوده (قراءة تقرير اليوم بس) ----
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

    // ---- كتابة تقرير اليوم بتاعي (ملخص بس: إيراد، عدد فواتير، حضور/غياب — مش بياناتي كلها) ----
    // بنستخدم بالظبط نفس تعريف "اليوم" واللي الصالون نفسه شايفه في تقاريره (getTodayISO: يوم الشغل بيبدأ 5 الصبح مش نص الليل)
    let pending = false;
    function writeReportNow() {
        try {
            const uid = myUid();
            if (!uid || typeof appState === 'undefined' || !appState) return;
            if (typeof cloudSynced !== 'undefined' && !cloudSynced) return; // لسه ما وصلش آخر تحديث من السحابة؛ ما نكتبش تقرير ناقص/فاضي فوق الحقيقي
            const ds = (typeof getTodayISO === 'function') ? getTodayISO() : null; if (!ds) return;
            const invs = (appState.invoices || []).filter(x => x && !x.deleted && x.date === ds);
            const revenue = invs.reduce((t, x) => t + (Number(x.total) || 0), 0);
            const att = (appState.attendanceRecords || {})[ds] || {};
            let present = 0, absent = 0;
            Object.keys(att).forEach(k => { const st = att[k] && att[k].status; if (st === 'present') present++; else if (st === 'absent') absent++; });
            const rep = { date: ds, revenue: revenue, invoiceCount: invs.length, present: present, absent: absent, name: (appState.salonInfo && appState.salonInfo.name) || '', _ts: Date.now() };
            firebase.database().ref('salon_reports/' + uid).set(rep).catch(() => { });
        } catch (e) { }
    }
    window.flTouchReport = function () { if (pending) return; pending = true; setTimeout(() => { pending = false; writeReportNow(); }, 3000); };
    setInterval(() => { try { if (myUid()) writeReportNow(); } catch (e) { } }, 120000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { try { window.flTouchReport(); } catch (e) { } } });

    // ===================== الواجهة: تاب "🏢 الفروع" في التقارير =====================
    // ملحوظة: فيه esc() تانية في ui.js بتعمل حاجة مختلفة خالص (regex-escape مش HTML-escape)،
    // فعشان ما نتصادمش معاها بنعمل نسخة خاصة بينا هنا.
    function flEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    function flFmt(n) { return (Number(n) || 0).toLocaleString('ar-EG'); }
    function flCard(label, val) { return '<div class="bg-darkbg border border-bordergold rounded-xl p-3 text-center"><div class="text-[11px] text-gray-400">' + label + '</div><div class="text-lg font-black text-gold mt-1">' + val + '</div></div>'; }
    function flReportBody(rep, denied) {
        if (denied) return '<p class="text-amber-300 text-xs">🔒 صاحب الصالون ده قفل المتابعة، مش هتقدر تشوف تقريره تاني.</p>';
        if (!rep) return '<p class="text-gray-500 text-xs">لسه مفيش تقرير وصل من الصالون ده (البرنامج عنده لازم يكون مفتوح مرة على الأقل النهاردة).</p>';
        const ds = (typeof getTodayISO === 'function') ? getTodayISO() : '';
        const old = !!ds && rep.date !== ds;
        return (old ? '<p class="text-amber-300 text-[11px] mb-2">⚠️ آخر تقرير وصل بتاريخ ' + flEsc(rep.date || '') + ' (مش النهاردة)</p>' : '')
            + '<div class="grid grid-cols-3 gap-2">' + flCard('الإيراد', flFmt(rep.revenue) + ' ج') + flCard('عدد الفواتير', flFmt(rep.invoiceCount)) + flCard('حاضر/غايب', flFmt(rep.present) + '/' + flFmt(rep.absent)) + '</div>';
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
    window.renderFollowedReport = function () {
        const v = document.getElementById('rep-tab-followed'); if (!v) return;
        v.innerHTML = '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3">'
            + '<h2 class="text-base font-black text-white">🔑 كود المتابعة بتاعي</h2>'
            + '<p class="text-gray-400 text-xs leading-relaxed">ادّي الكود ده لصاحب أي صالون عايز يتابع تقرير اليوم بتاعك (قراءة بس، تقدر تقفلها إمتى ما عايز).</p>'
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
            + '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3"><h2 class="text-base font-black text-white">👀 مين بيتابعك</h2><div id="fl-followers-list" class="space-y-2"><p class="text-gray-500 text-xs">جاري التحميل...</p></div></div>';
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
        flRenderFollows(v); flRenderFollowers(v);
    };
})();
