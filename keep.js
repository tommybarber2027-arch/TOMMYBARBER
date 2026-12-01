// بقاء الدخول في تطبيق الكمبيوتر والموبايل: لو "تذكرني" متعلّم، البرنامج بيفتح من غير باسورد لمدة 30 يوم
// بيتلغي لوحده لو الباسورد اتغيّر، أو ضغطت "خروج"، أو عدّت المدة. في المتصفح العادي مفيش تغيير.
(function () {
    const KEY = 'tb_keep', DAYS = 30;
    const native = () => !!(window.tbNative || (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()));
    const rd = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
    const wr = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch (e) { } };
    let auto = false;
    const cl = window.completeLogin;
    if (typeof cl === 'function') window.completeLogin = completeLogin = function (user) {
        const r = cl.apply(this, arguments);
        try { if (native() && user) { const rem = document.getElementById('lg-rem'); if (auto || (rem && rem.checked)) wr({ id: user.id, h: user.passHash, t: Date.now() }); else wr(null); } } catch (e) { }
        return r;
    };
    const lo = window.logoutUser;
    if (typeof lo === 'function') window.logoutUser = logoutUser = function () { wr(null); return lo.apply(this, arguments); };
    function tryAuto() {
        if (!native() || currentUser) return true;
        if (gateOn) return false;
        const k = rd(); if (!k) return true;
        if (Date.now() - (k.t || 0) > DAYS * 86400000) { wr(null); return true; }
        const u = (appState.users || []).find(x => x.id === k.id);
        if (!u || !u.passHash || u.passHash !== k.h || u.mustChange) { wr(null); return true; }
        if (!cloudSynced && !(window.__keepWait > 8)) { window.__keepWait = (window.__keepWait || 0) + 1; return false; }   // نستنى السحابة شوية عشان نتأكد إن الباسورد ما اتغيّرش
        auto = true; try { completeLogin(u); } finally { auto = false; } return true;
    }
    let n = 0; const iv = setInterval(() => { try { if (tryAuto() || ++n > 80) clearInterval(iv); } catch (e) { clearInterval(iv); } }, 500);
})();

// تحميل التطبيق: زر واحد بيفتح اختيارات ويندوز / أندرويد / آيفون (بيتخفى جوه التطبيق نفسه)
(function () {
    const hide = () => { try { if (window.tbNative || (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) { ['dl-row', 'dl-card'].forEach(i => { const r = document.getElementById(i); if (r) r.style.display = 'none'; }); } } catch (e) { } };
    hide(); setTimeout(hide, 800);
    const IC = {
        win: '<svg viewBox="0 0 24 24"><path d="M3 5.5l7.5-1v6.7H3V5.5zm8.5-1.2L21 3v8.2h-9.5V4.3zM3 12.8h7.5v6.7L3 18.5v-5.7zm8.5 0H21V21l-9.5-1.3v-6.9z"/></svg>',
        and: '<svg viewBox="0 0 24 24"><path d="M6 18c0 .55.45 1 1 1h1v3.5a1.5 1.5 0 003 0V19h2v3.5a1.5 1.5 0 003 0V19h1c.55 0 1-.45 1-1V8H6v10zM3.5 8A1.5 1.5 0 002 9.5v7a1.5 1.5 0 003 0v-7A1.5 1.5 0 003.5 8zm17 0A1.5 1.5 0 0019 9.5v7a1.5 1.5 0 003 0v-7A1.5 1.5 0 0020.5 8zM15.53 2.16l1.3-1.3a.5.5 0 00-.7-.7l-1.48 1.48A5.9 5.9 0 0012 1c-.96 0-1.86.23-2.66.64L7.85.16a.5.5 0 00-.7.7l1.3 1.3A5.98 5.98 0 006 7h12a5.98 5.98 0 00-2.47-4.84z"/></svg>',
        ios: '<svg viewBox="0 0 24 24"><path d="M16.37 12.6c-.03-2.5 2.04-3.7 2.13-3.76-1.16-1.7-2.97-1.93-3.61-1.96-1.54-.16-3 .9-3.78.9-.78 0-1.98-.88-3.25-.85-1.67.02-3.21.97-4.07 2.47-1.74 3.01-.44 7.47 1.25 9.92.83 1.2 1.82 2.55 3.12 2.5 1.25-.05 1.72-.81 3.24-.81 1.51 0 1.94.81 3.26.78 1.35-.02 2.2-1.22 3.02-2.43.95-1.39 1.34-2.74 1.37-2.81-.03-.01-2.62-1-2.68-3.95zM13.9 5.2c.69-.84 1.16-2 1.03-3.16-1 .04-2.2.66-2.92 1.5-.64.74-1.2 1.92-1.05 3.05 1.11.09 2.24-.56 2.94-1.39z"/></svg>'
    };
    window.dlClose = () => { const d = document.getElementById('dl-modal'); if (d) d.remove(); };
    window.dlOpen = function () {
        dlClose();
        const d = document.createElement('div'); d.id = 'dl-modal';
        d.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:16px';
        d.onclick = e => { if (e.target === d) dlClose(); };
        d.innerHTML = '<div style="background:#15130f;border:1px solid #6b5420;border-radius:20px;max-width:360px;width:100%;padding:20px;direction:rtl;text-align:center"><div style="color:#e8c766;font-weight:900;font-size:16px;margin-bottom:4px">تحميل التطبيق</div><div style="color:#9a8f73;font-size:12px;margin-bottom:14px">اختار جهازك</div><div style="display:grid;gap:10px">'
            + '<a class="dl-b" style="flex-direction:row;justify-content:center;font-size:14px" href="downloads/Fingo-Salon-Setup.exe?v=1219" download="Fingo-Salon-Setup-1219.exe" onclick="setTimeout(dlClose,300)">' + IC.win + '<span>ويندوز (كمبيوتر)</span></a>'
            + '<a class="dl-b" style="flex-direction:row;justify-content:center;font-size:14px" href="downloads/Fingo-Salon.apk?v=1219" download="Fingo-Salon-1219.apk" onclick="setTimeout(dlClose,300)">' + IC.and + '<span>أندرويد</span></a>'
            + '<a class="dl-b" style="flex-direction:row;justify-content:center;font-size:14px" href="#" onclick="dlClose();dlIphone();return false">' + IC.ios + '<span>آيفون</span></a>'
            + '</div><button type="button" onclick="dlClose()" style="margin-top:14px;background:none;border:0;color:#9a8f73;font-size:12px">إغلاق</button></div>';
        document.body.appendChild(d);
    };
    window.dlIphone = function () {
        askBox('تثبيت على الآيفون', '<ol class="text-gray-200 text-xs leading-loose" style="padding-right:18px;list-style:decimal"><li>افتح الموقع في متصفح <b>سفاري</b> (Safari).</li><li>دوس زر المشاركة <b>⬆︎</b> اللي تحت.</li><li>اختار <b>«إضافة إلى الشاشة الرئيسية»</b>.</li><li>دوس <b>إضافة</b>، وهتلاقي أيقونة Fingo Salon على الشاشة.</li></ol>', () => true, 'تمام');
    };
})();

// بعد ربط جهاز جديد بحساب الصالون (اسم المستخدم + كلمة المرور): دخول المدير مرة واحدة تلقائي من غير شاشة تانية
(function () {
    let n = 0; const iv = setInterval(() => {
        n++;
        try {
            let t = 0; try { t = +localStorage.getItem('tb_first_login') || 0; } catch (e) { }
            if (!t || Date.now() - t > 180000) { try { localStorage.removeItem('tb_first_login'); } catch (e) { } return clearInterval(iv); }
            if (currentUser) { localStorage.removeItem('tb_first_login'); return clearInterval(iv); }
            const u = !gateOn && cloudSynced && !startedVirgin && (appState.users || []).find(x => x.id === masterId() && x.passHash);
            if (u) { clearInterval(iv); localStorage.removeItem('tb_first_login'); completeLogin(u); }
            else if (n > 120) { clearInterval(iv); localStorage.removeItem('tb_first_login'); }
        } catch (e) { clearInterval(iv); }
    }, 500);
})();
