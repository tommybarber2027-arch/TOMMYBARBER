// شات دعم فني مباشر بين صاحب الصالون وفادي (صاحب البرنامج) — نفس الـ Firebase المستخدم أصلاً، بدون أي تكلفة إضافية.
// بيانات الشات بتتخزن في مسار منفصل تمامًا (support_s) عشان ميتلخبطش أبدًا مع بيانات الصالون الأساسية.
// صور الدعم الفني بتترفع على Storage تحت support_uploads/<uid>/ (قواعد منفصلة في storage.rules).
(function () {
    let listenerRef = null, seenTs = 0, uidCache = null;

    function fbReady() { return typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length && firebase.database; }

    function esc(s) { return String(s == null ? '' : s); } // مش محتاجينها لـ textContent بس سايبينها لو احتجنا

    // أي حساب فايربيز حقيقي للمستخدم الحالي، حتى لو مسار المزامنة الكامل (cloudNode) لسه بيتظبط — الشات مش محتاج أكتر من كده
    function suppUid() {
        const strict = (typeof window.getSalonUid === 'function') ? window.getSalonUid() : null;
        if (strict) return strict;
        try { const u = firebase.auth().currentUser; return (u && u.uid) ? u.uid : null; } catch (e) { return null; }
    }
    function suppName() {
        try { return (appState && appState.salonInfo && appState.salonInfo.name) || (currentUser && currentUser.displayName) || ''; } catch (e) { return ''; }
    }
    function getStg() { try { return firebase.storage(); } catch (e) { return null; } }

    window.suppOpen = function () {
        suppClose();
        const uid = suppUid();
        const d = document.createElement('div'); d.id = 'supp-modal';
        d.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.82);display:flex;align-items:center;justify-content:center;padding:16px';
        d.onclick = e => { if (e.target === d) suppClose(); };

        if (!uid || !fbReady()) {
            d.innerHTML = '<div style="background:#15130f;border:1px solid #6b5420;border-radius:20px;max-width:380px;width:100%;padding:20px;direction:rtl;text-align:center">'
                + '<div style="color:#e8c766;font-weight:900;font-size:16px;margin-bottom:10px">الدعم الفني</div>'
                + '<p style="color:#c9bfa6;font-size:13px;line-height:1.9;margin:0 0 16px">الشات المباشر محتاج حساب الصالون يكون متسجّل، أو محتاج اتصال إنترنت. تقدر دلوقتي تتواصل مباشرة على واتساب وهنرد عليك بسرعة.</p>'
                + '<a href="https://wa.me/201000746687" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:8px;color:#25D366;font-weight:900;font-size:15px;text-decoration:none;margin-bottom:14px">تواصل على واتساب</a>'
                + '<button type="button" onclick="suppClose()" style="display:block;margin:0 auto;background:none;border:1px solid #352c17;color:#9a8f73;padding:8px 18px;border-radius:10px;font-size:12px;cursor:pointer">إغلاق</button>'
                + '</div>';
            document.body.appendChild(d);
            return;
        }

        try { seenTs = Number(localStorage.getItem('supp_seen_' + uid) || 0); } catch (e) { seenTs = 0; }

        d.innerHTML = '<div style="background:#15130f;border:1px solid #6b5420;border-radius:20px;max-width:420px;width:100%;max-height:82vh;display:flex;flex-direction:column;direction:rtl;text-align:right;box-shadow:0 20px 60px rgba(0,0,0,.5)">'
            + '<div style="padding:14px 16px;flex-shrink:0;display:flex;align-items:center;gap:10px;border-bottom:1px solid #2a2415;background:linear-gradient(180deg,#1a160d,#15130f)">'
            + '<div style="width:34px;height:34px;border-radius:999px;background:linear-gradient(135deg,#e8c766,#b88a2e);display:flex;align-items:center;justify-content:center;color:#1a1405;font-weight:900;font-size:15px;flex-shrink:0">💬</div>'
            + '<div style="flex:1;min-width:0"><div style="color:#e8c766;font-weight:900;font-size:14px">الدعم الفني</div><div style="color:#8a8064;font-size:10.5px">بنرد عادة في أقرب وقت</div></div>'
            + '<button type="button" onclick="suppClose()" style="background:none;border:0;color:#9a8f73;font-size:20px;line-height:1;cursor:pointer;padding:4px">×</button>'
            + '</div>'
            + '<div id="supp-msgs" style="flex:1;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:9px;min-height:180px;background:#100e0a"></div>'
            + '<div id="supp-upload-bar" style="display:none;padding:6px 16px 0;color:#8a8064;font-size:11px"></div>'
            + '<div style="padding:10px 12px;border-top:1px solid #2a2415;display:flex;gap:8px;flex-shrink:0;align-items:center;background:#15130f">'
            + '<input type="file" id="supp-img-inp" accept="image/*" style="display:none">'
            + '<button type="button" id="supp-img-btn" title="إرسال صورة" style="background:#1f1b10;border:1px solid #352c17;color:#e8c766;border-radius:10px;width:38px;height:38px;flex-shrink:0;font-size:16px;cursor:pointer">📷</button>'
            + '<input id="supp-input" maxlength="1000" placeholder="اكتب رسالتك هنا..." style="flex:1;background:#0e0c08;border:1px solid #352c17;border-radius:10px;padding:9px 12px;font-size:13px;color:#fff;outline:none;min-width:0">'
            + '<button type="button" id="supp-send" style="background:#e8c766;color:#1a1405;border:0;border-radius:10px;padding:0 16px;height:38px;font-weight:900;font-size:13px;cursor:pointer;flex-shrink:0">إرسال</button>'
            + '</div></div>';
        document.body.appendChild(d);

        const input = document.getElementById('supp-input');
        const send = () => {
            const text = (input.value || '').trim();
            if (!text) return;
            if (text.length > 1000) { showToast && showToast('الرسالة طويلة جدًا', 'error'); return; }
            input.value = '';
            firebase.database().ref('support_s/' + uid + '/msgs').push({ from: 'user', text: text, name: suppName(), createdAt: firebase.database.ServerValue.TIMESTAMP }).catch(() => { try { showToast('تعذر الإرسال، اتأكد من الإنترنت وجرّب تاني', 'error'); } catch (e) { } });
        };
        document.getElementById('supp-send').onclick = send;
        input.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });

        const imgInp = document.getElementById('supp-img-inp'), imgBtn = document.getElementById('supp-img-btn'), bar = document.getElementById('supp-upload-bar');
        imgBtn.onclick = () => imgInp.click();
        imgInp.addEventListener('change', () => {
            const file = imgInp.files && imgInp.files[0]; imgInp.value = '';
            if (!file) return;
            if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) { showToast && showToast('الصورة لازم تكون أقل من 8 ميجا', 'error'); return; }
            const stg = getStg();
            if (!stg) { showToast && showToast('خدمة رفع الصور مش متاحة دلوقتي', 'error'); return; }
            bar.style.display = 'block'; bar.textContent = 'جاري رفع الصورة...'; imgBtn.disabled = true;
            const mid = firebase.database().ref('support_s/' + uid + '/msgs').push().key;
            const sref = stg.ref('support_uploads/' + uid + '/' + mid + '_' + file.name.replace(/[^\w.\-]/g, '_').slice(0, 60));
            sref.put(file).then(t => t.ref.getDownloadURL()).then(url => {
                return firebase.database().ref('support_s/' + uid + '/msgs/' + mid).set({ from: 'user', text: '', imageUrl: url, name: suppName(), createdAt: firebase.database.ServerValue.TIMESTAMP });
            }).then(() => { bar.style.display = 'none'; }).catch(() => { bar.style.display = 'none'; showToast && showToast('فشل رفع الصورة', 'error'); }).finally(() => { imgBtn.disabled = false; });
        });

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
                bubble.style.cssText = 'max-width:78%;padding:' + (m.imageUrl ? '5px' : '8px 12px') + ';border-radius:14px;font-size:13px;line-height:1.7;white-space:pre-wrap;word-break:break-word;box-shadow:0 2px 8px rgba(0,0,0,.25);'
                    + (mine ? 'background:#e8c766;color:#1a1405;border-bottom-left-radius:4px' : 'background:#1f1b10;color:#f0e6c8;border:1px solid #352c17;border-bottom-right-radius:4px');
                if (m.imageUrl) {
                    const img = document.createElement('img');
                    img.src = m.imageUrl; img.style.cssText = 'max-width:100%;max-height:220px;border-radius:10px;display:block;cursor:pointer';
                    img.onclick = () => window.open(m.imageUrl, '_blank');
                    bubble.appendChild(img);
                    if (m.text) { const cap = document.createElement('div'); cap.style.cssText = 'padding:6px 4px 2px'; cap.textContent = m.text; bubble.appendChild(cap); }
                } else {
                    bubble.textContent = m.text || '';   // textContent فقط، أبدًا innerHTML، حتى لا يتمكن أحد من حقن كود عبر رسالة
                }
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
        const uid = uidCache || suppUid();
        if (!uid) { dot.style.display = 'none'; return; }
        let seen = 0; try { seen = Number(localStorage.getItem('supp_seen_' + uid) || 0); } catch (e) { }
        dot.style.display = (dot.dataset.lastAdmin && Number(dot.dataset.lastAdmin) > seen) ? 'block' : 'none';
    }

    // مراقبة هادية لآخر رسالة عشان نظهر نقطة حمراء صغيرة لو فادي رد ومحدش شافها لسه، حتى والمودال مقفول
    function suppWatchBadge() {
        const uid = suppUid();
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
