// تنبيه التحديث: بيقارن رقم نسخة البرنامج بأحدث نسخة على الموقع، ولو في أحدث بيظهر شريط "حدّث الآن"
(function () {
    let shown = false;
    async function latest() {
        const r = await fetch('core.js?_=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return 0;
        const m = (await r.text()).match(/APP_BUILD\s*=\s*(\d+)/); return m ? Number(m[1]) : 0;
    }
    window.appUpdateNow = async function () {
        try { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(x => x.unregister())); } catch (e) { }
        try { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (e) { }
        location.reload();
    };
    function bar() {
        if (shown) return; shown = true;
        const d = document.createElement('div'); d.id = 'upd-bar';
        d.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9999;background:linear-gradient(90deg,#b8892b,#f0d27a);color:#1a1405;font-weight:800;font-size:13px;padding:9px 12px;display:flex;gap:10px;align-items:center;justify-content:center;direction:rtl';
        d.innerHTML = '<span>فيه نسخة جديدة من البرنامج</span><button type="button" onclick="appUpdateNow()" style="background:#1a1405;color:#f0d27a;border:0;border-radius:9px;padding:5px 12px;font-weight:800">حدّث الآن</button><button type="button" onclick="this.parentNode.remove()" style="background:none;border:0;font-size:16px;color:#1a1405">×</button>';
        document.body.appendChild(d);
    }
    // بيرجّع true لو فيه تحديث. quiet=false بيظهر رسالة "أنت على آخر نسخة"
    window.appCheckUpdate = async function (quiet) {
        try {
            const l = await latest(), cur = (typeof APP_BUILD !== 'undefined') ? APP_BUILD : 0;
            if (l > cur) { bar(); return true; }
            if (!quiet && typeof showToast === 'function') showToast('أنت على آخر نسخة ✓');
        } catch (e) { if (!quiet && typeof showToast === 'function') showToast('مقدرتش أتأكد من التحديث. اتأكد من النت', 'error'); }
        return false;
    };
    setTimeout(() => appCheckUpdate(true), 4000);
    setInterval(() => appCheckUpdate(true), 30 * 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) appCheckUpdate(true); });
})();
