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

// أزرار تحميل التطبيق في شاشة الدخول: بتتخفى جوه التطبيق نفسه، وآيفون بيعرض الإرشادات
(function () {
    const hide = () => { try { if (window.tbNative || (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) { const r = document.getElementById('dl-row'); if (r) r.style.display = 'none'; } } catch (e) { } };
    hide(); setTimeout(hide, 800);
    window.dlIphone = function () {
        askBox('تثبيت على الآيفون', '<ol class="text-gray-200 text-xs leading-loose" style="padding-right:18px;list-style:decimal"><li>افتح الموقع في متصفح <b>سفاري</b> (Safari).</li><li>دوس زر المشاركة <b>⬆︎</b> اللي تحت.</li><li>اختار <b>«إضافة إلى الشاشة الرئيسية»</b>.</li><li>دوس <b>إضافة</b>، وهتلاقي أيقونة Fingo Salon على الشاشة.</li></ol>', () => true, 'تمام');
    };
})();
