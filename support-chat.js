// شات دعم فني مباشر بين صاحب الصالون وفادي (صاحب البرنامج) — نفس الـ Firebase المستخدم أصلاً، بدون أي تكلفة إضافية.
// بيانات الشات بتتخزن في مسار منفصل تمامًا (support_s) عشان ميتلخبطش أبدًا مع بيانات الصالون الأساسية.
(function () {
    let listenerRef = null, seenTs = 0, uidCache = null;

    function fbReady() { return typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length && firebase.database; }

    function esc(s) { return String(s == null ? '' : s); } // مش محتاجينها لـ textContent بس سايبينها لو احتجنا

    window.suppOpen = function () {
        suppClose();
        const uid = (typeof window.getSalonUid === 'function') ? window.getSalonUid() : null;
        const d = document.createElement('div'); d.id = 'supp-modal';
        d.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:16px';
        d.onclick = e => { if (e.target === d) suppClose(); };

        if (!uid || !fbReady()) {
            d.innerHTML = '<div style="background:#15130f;border:1px solid #6b5420;border-radius:20px;max-width:380px;width:100%;padding:20px;direction:rtl;text-align:center">'
                + '<div style="color:#e8c766;font-weight:900;font-size:16px;margin-bottom:10px">الدعم الفني</div>'
                + '<p style="color:#c9bfa6;font-size:13px;line-height:1.9;margin:0 0 16px">الشات المباشر محتاج حساب الصالون (المزامنة) يكون متفعّل عشان نقدر نربطك بيه، أو محتاج اتصال إنترنت. تقدر دلوقتي تتواصل مباشرة على واتساب وهنرد عليك بسرعة.</p>'
                + '<a href="https://wa.me/201000746687" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:8px;color:#25D366;font-weight:900;font-size:15px;text-decoration:none;margin-bottom:14px">تواصل على واتساب</a>'
                + '<button type="button" onclick="suppClose()" style="display:block;margin:0 auto;background:none;border:1px solid #352c17;color:#9a8f73;padding:8px 18px;border-radius:10px;font-size:12px;cursor:pointer">إغلاق</button>'
                + '</div>';
            document.body.appendChild(d);
            return;
        }

        try { seenTs = Number(localStorage.getItem('supp_seen_' + uid) || 0); } catch (e) { seenTs = 0; }

        d.innerHTML = '<div style="background:#15130f;border:1px solid #6b5420;border-radius:20px;max-width:420px;width:100%;max-height:82vh;display:flex;flex-direction:column;direction:rtl;text-align:right">'
            + '<div style="padding:16px 16px 10px;flex-shrink:0;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2a2415">'
            + '<div style="color:#e8c766;font-weight:900;font-size:15px">الدعم الفني</div>'
            + '<button type="button" onclick="suppClose()" style="background:none;border:0;color:#9a8f73;font-size:20px;line-height:1;cursor:pointer">×</button>'
            + '</div>'
            + '<div id="supp-msgs" style="flex:1;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:8px;min-height:180px"></div>'
            + '<div style="padding:10px 12px;border-top:1px solid #2a2415;display:flex;gap:8px;flex-shrink:0">'
            + '<input id="supp-input" maxlength="1000" placeholder="اكتب رسالتك هنا..." style="flex:1;background:#0e0c08;border:1px solid #352c17;border-radius:10px;padding:9px 12px;font-size:13px;color:#fff;outline:none">'
            + '<button type="button" id="supp-send" style="background:#e8c766;color:#1a1405;border:0;border-radius:10px;padding:0 16px;font-weight:900;font-size:13px;cursor:pointer">إرسال</button>'
            + '</div></div>';
        document.body.appendChild(d);

        const input = document.getElementById('supp-input');
        const send = () => {
            const text = (input.value || '').trim();
            if (!text) return;
            if (text.length > 1000) { showToast && showToast('الرسالة طويلة جدًا', 'error'); return; }
            input.value = '';
            firebase.database().ref('support_s/' + uid + '/msgs').push({ from: 'user', text: text, createdAt: firebase.database.ServerValue.TIMESTAMP }).catch(() => { try { showToast('تعذر الإرسال، اتأكد من الإنترنت وجرّب تاني', 'error'); } catch (e) { } });
        };
        document.getElementById('supp-send').onclick = send;
        input.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });

        listenerRef = firebase.database().ref('support_s/' + uid + '/msgs').limitToLast(100);
        listenerRef.on('value', snap => {
            const val = snap.val() || {};
            const list = Object.keys(val).map(k => val[k]).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
            const box = document.getElementById('supp-msgs');
            if (!box) return;
            box.innerHTML = '';
            if (!list.length) {
                const empty = document.createElement('div');
                empty.style.cssText = 'color:#6b6354;font-size:12px;text-align:center;padding:20px 0';
                empty.textContent = 'ابعت رسالتك وهيوصلك رد في أقرب وقت';
                box.appendChild(empty);
            }
            list.forEach(m => {
                const row = document.createElement('div');
                const mine = m.from === 'user';
                row.style.cssText = 'display:flex;' + (mine ? 'justify-content:flex-end' : 'justify-content:flex-start');
                const bubble = document.createElement('div');
                bubble.style.cssText = 'max-width:78%;padding:8px 12px;border-radius:14px;font-size:13px;line-height:1.7;white-space:pre-wrap;word-break:break-word;' + (mine ? 'background:#e8c766;color:#1a1405;border-bottom-left-radius:4px' : 'background:#1f1b10;color:#f0e6c8;border:1px solid #352c17;border-bottom-right-radius:4px');
                bubble.textContent = m.text || '';   // textContent فقط، أبدًا innerHTML، عشان مفيش حد يقدر يحقن كود من رسالة
                row.appendChild(bubble);
                box.appendChild(row);
            });
            box.scrollTop = box.scrollHeight;
            const last = list[list.length - 1];
            if (last && last.createdAt) { seenTs = Math.max(seenTs, last.createdAt); try { localStorage.setItem('supp_seen_' + uid, String(seenTs)); } catch (e) { } }
            suppUpdateDot();
        });
    };

    window.suppClose = function () {
        if (listenerRef) { try { listenerRef.off('value'); } catch (e) { } listenerRef = null; }
        const d = document.getElementById('supp-modal'); if (d) d.remove();
    };

    function suppUpdateDot() {
        const dot = document.getElementById('supp-dot');
        if (!dot) return;
        const uid = uidCache || ((typeof window.getSalonUid === 'function') ? window.getSalonUid() : null);
        if (!uid) { dot.style.display = 'none'; return; }
        let seen = 0; try { seen = Number(localStorage.getItem('supp_seen_' + uid) || 0); } catch (e) { }
        dot.style.display = (dot.dataset.lastAdmin && Number(dot.dataset.lastAdmin) > seen) ? 'block' : 'none';
    }

    // مراقبة هادية لآخر رسالة عشان نظهر نقطة حمراء صغيرة لو فادي رد ومحدش شافها لسه، حتى والمودال مقفول
    function suppWatchBadge() {
        const uid = (typeof window.getSalonUid === 'function') ? window.getSalonUid() : null;
        if (!uid) { uidCache = null; return; }
        if (uid === uidCache) return;   // متراقبين عليه خلاص
        uidCache = uid;
        if (!fbReady()) return;
        try {
            firebase.database().ref('support_s/' + uid + '/msgs').limitToLast(1).on('value', snap => {
                const val = snap.val() || {};
                const last = Object.values(val)[0];
                const dot = document.getElementById('supp-dot');
                if (!dot) return;
                if (last && last.from === 'admin') { dot.dataset.lastAdmin = String(last.createdAt || 0); } else { dot.dataset.lastAdmin = '0'; }
                suppUpdateDot();
            });
        } catch (e) { }
    }
    setInterval(suppWatchBadge, 4000);
    setTimeout(suppWatchBadge, 1500);
})();
