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
    function myUid() { try { return (typeof window.getSalonUid === 'function') ? window.getSalonUid() : null; } catch (e) { return null; } }
    function fdb() { return firebase.database(); }

    // ---- كود الدعوة بتاع صالوني (عشان صالون تاني يتابع تقاريري) ----
    window.flMyCode = function () { try { return localStorage.getItem('tb_follow_code') || ''; } catch (e) { return ''; } };
    function writeNewCode(cb) {
        const uid = myUid(); if (!uid) { cb && cb(null); return; }
        const code = genCode(8);
        fdb().ref('follow_codes/' + code).set({ uid: uid, createdAt: Date.now() }).then(() => {
            try { localStorage.setItem('tb_follow_code', code); } catch (e) { }
            cb && cb(code);
        }).catch(() => cb && cb(null));
    }
    window.flEnsureCode = function (cb) { const c = window.flMyCode(); if (c) { cb && cb(c); return; } writeNewCode(cb); };
    window.flRegenCode = function (cb) { writeNewCode(cb); };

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
            const at = Date.now(), up = {};
            up['follows/' + uid + '/' + d.uid] = { name: label, addedAt: at };
            up['followers/' + d.uid + '/' + uid] = { code: code, name: label, addedAt: at };
            fdb().ref().update(up).then(() => cb && cb(null)).catch(() => cb && cb('الكود ده قديم أو مش صحيح'));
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
    window.flListFollows = function (cb) { const uid = myUid(); if (!uid) { cb && cb({}); return; } fdb().ref('follows/' + uid).on('value', sn => cb && cb(sn.val() || {})); };
    window.flListFollowers = function (cb) { const uid = myUid(); if (!uid) { cb && cb({}); return; } fdb().ref('followers/' + uid).on('value', sn => cb && cb(sn.val() || {})); };
    window.flGetReport = function (buid, cb) { fdb().ref('salon_reports/' + buid).once('value').then(sn => cb && cb(sn.val())).catch(() => cb && cb(null)); };

    // ---- كتابة تقرير اليوم بتاعي (ملخص بس: إيراد، عدد فواتير، حضور/غياب — مش بياناتي كلها) ----
    function todayStr(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    let pending = false;
    function writeReportNow() {
        try {
            const uid = myUid(); if (!uid || typeof appState === 'undefined' || !appState) return;
            const ds = todayStr();
            const invs = (appState.invoices || []).filter(x => x && !x.deleted && todayStr(new Date(Number(x.at || x.createdAt || 0))) === ds);
            const revenue = invs.reduce((t, x) => t + (Number(x.total) || 0), 0);
            const att = (appState.attendanceRecords || {})[ds] || {};
            let present = 0, absent = 0;
            Object.keys(att).forEach(k => { const a = att[k]; if (a && (a.status === 'present' || a === 'present' || a.in)) present++; else if (a && (a.status === 'absent' || a === 'absent')) absent++; });
            const rep = { date: ds, revenue: revenue, invoiceCount: invs.length, present: present, absent: absent, name: (appState.salonInfo && appState.salonInfo.name) || '', _ts: Date.now() };
            firebase.database().ref('salon_reports/' + uid).set(rep).catch(() => { });
        } catch (e) { }
    }
    window.flTouchReport = function () { if (pending) return; pending = true; setTimeout(() => { pending = false; writeReportNow(); }, 3000); };
    setInterval(() => { try { if (myUid()) writeReportNow(); } catch (e) { } }, 120000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { try { window.flTouchReport(); } catch (e) { } } });
})();
