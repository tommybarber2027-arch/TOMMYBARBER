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
                ref.onDisconnect().update({ online: false, ts: firebase.database.ServerValue.TIMESTAMP }).then(() => {
                    ref.set({ online: true, ts: firebase.database.ServerValue.TIMESTAMP, type: type }).catch(() => { });
                }).catch(() => { });
            });
            window.addEventListener('beforeunload', () => { try { ref.update({ online: false, ts: Date.now() }); } catch (e) { } });
        } catch (e) { started = null; } // سيبها تحاول تاني لو حصل خطأ
    }
    setInterval(tick, 4000);
    tick();
})();
