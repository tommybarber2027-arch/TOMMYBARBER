// presence.js — بيبلّغ لوحة التحكم إن الصالون فاتح دلوقتي (online) ومن جهاز موبايل ولا كمبيوتر.
// ملف منفصل تمامًا عن core.js: بيكتب بس على مسار جديد presence/<uid>/<deviceId> ومايلمسش appState ولا الـ sync الأساسي خالص.
(function () {
    'use strict';
    function deviceId() {
        try {
            let id = localStorage.getItem('tb_device_id');
            if (!id) { id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); localStorage.setItem('tb_device_id', id); }
            return id;
        } catch (e) { return 'd' + Math.random().toString(36).slice(2, 10); }
    }
    function deviceType() {
        try { return /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 'mobile' : 'computer'; } catch (e) { return 'computer'; }
    }
    let started = null; // uid الصالون اللي بدأنا نتابع حضوره
    let sessionSince = null; // وقت بداية الجلسة الحالية لهذا الجهاز (بيتحدد مرة واحدة لكل اتصال)

    // ---- حد الأجهزة ونوعها: فقط إذا حدّد الأدمن شيئًا فعليًا (لا يوجد قفل افتراضي على الصالونات القديمة) ----
    const STALE_MS = 300000; // 5 دقايق: أي جهاز آخر نبضة ليه أقدم من كده نعتبره مقفول فعليًا (مش لسه فاتح)
    let serverOffset = 0;
    let enforceStarted = false;
    let overlayEl = null;
    function showOverlay(show, title, sub) {
        try {
            if (!show) { if (overlayEl) { overlayEl.remove(); overlayEl = null; } return; }
            if (overlayEl) { const t = overlayEl.querySelector('[data-t]'), s = overlayEl.querySelector('[data-s]'); if (t) t.textContent = title; if (s) s.textContent = sub; return; }
            overlayEl = document.createElement('div');
            overlayEl.setAttribute('style', 'position:fixed;inset:0;z-index:999999;background:rgba(10,10,10,.92);color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font-family:inherit;direction:rtl');
            overlayEl.innerHTML = '<div style="max-width:380px"><div style="font-size:40px;margin-bottom:12px">🔒</div><div data-t style="font-size:18px;font-weight:700;margin-bottom:8px">' + title + '</div><div data-s style="font-size:14px;opacity:.85">' + sub + '</div></div>';
            (document.body || document.documentElement).appendChild(overlayEl);
        } catch (e) { }
    }
    function enforceDeviceLimit(uid, did, myType) {
        if (enforceStarted) return;
        enforceStarted = true;
        let maxDevices = null, blockMobile = false, blockComputer = false, presenceSnap = null;
        function evaluate() {
            try {
                if ((myType === 'mobile' && blockMobile) || (myType === 'computer' && blockComputer)) {
                    showOverlay(true, myType === 'mobile' ? 'الموبايل مقفول على الحساب ده' : 'الكمبيوتر مقفول على الحساب ده', 'كلم الدعم الفني لو محتاج تفتح من هنا.');
                    return;
                }
                if (!maxDevices || maxDevices < 1) { showOverlay(false); return; } // لا يوجد حد محدَّد = لا قفل
                const now = Date.now() + serverOffset;
                const entries = Object.entries(presenceSnap || {}).filter(([, v]) => v && v.online && (now - Number(v.ts || 0)) < STALE_MS);
                if (!entries.length) { showOverlay(false); return; }
                entries.sort((a, b) => Number(a[1].since || a[1].ts || 0) - Number(b[1].since || b[1].ts || 0));
                const allowed = entries.slice(0, maxDevices).map(e => e[0]);
                const stillPresent = entries.some(e => e[0] === did);
                showOverlay(stillPresent && !allowed.includes(did), 'تخطيت عدد الأجهزة المسموح بيها (' + maxDevices + ')', 'قفل جهاز تاني فاتح عليه نفس الحساب عشان تكمل هنا، أو كلم الدعم الفني لزيادة الحد.');
            } catch (e) { showOverlay(false); } // أي خطأ = نسيب الشغل عادي، أهم حاجة منوقفش حد شغال بالغلط
        }
        try {
            firebase.database().ref('.info/serverTimeOffset').on('value', s => { serverOffset = Number(s.val()) || 0; }, () => { });
            firebase.database().ref('signups/' + uid + '/maxDevices').on('value', s => { maxDevices = s.val(); evaluate(); }, () => { showOverlay(false); });
            firebase.database().ref('signups/' + uid + '/blockMobile').on('value', s => { blockMobile = !!s.val(); evaluate(); }, () => { });
            firebase.database().ref('signups/' + uid + '/blockComputer').on('value', s => { blockComputer = !!s.val(); evaluate(); }, () => { });
            firebase.database().ref('presence/' + uid).on('value', s => { presenceSnap = s.val(); evaluate(); }, () => { showOverlay(false); });
        } catch (e) { showOverlay(false); }
    }

    function tick() {
        const uid = (typeof window.getSalonUid === 'function') ? window.getSalonUid() : null;
        if (!uid || uid === started) return;
        if (typeof firebase === 'undefined' || !firebase.database) return;
        started = uid;
        try {
            const did = deviceId(), type = deviceType();
            const ref = firebase.database().ref('presence/' + uid + '/' + did);
            firebase.database().ref('.info/connected').on('value', snap => {
                if (snap.val() !== true) return;
                sessionSince = Date.now();
                ref.onDisconnect().update({ online: false, ts: firebase.database.ServerValue.TIMESTAMP }).then(() => {
                    ref.set({ online: true, ts: firebase.database.ServerValue.TIMESTAMP, since: sessionSince, type: type }).catch(() => { });
                }).catch(() => { });
            });
            // نبضة كل دقيقة تقريبًا عشان الجهاز يفضل ظاهر "شغال" طول ما هو فاتح، مش بس أول ما يفتح (online:true كمان، عشان قفل تاب تاني ما يطفيش الجهاز ده)
            setInterval(() => { try { ref.update({ online: true, ts: firebase.database.ServerValue.TIMESTAMP }); } catch (e) { } }, 60000);
            window.addEventListener('beforeunload', () => { try { ref.update({ online: false, ts: Date.now() }); } catch (e) { } });
            try { enforceDeviceLimit(uid, did, type); } catch (e) { }
        } catch (e) { started = null; } // سيبها تحاول تاني لو حصل خطأ
    }
    setInterval(tick, 4000);
    tick();
})();
