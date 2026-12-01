// تحديث "غلاف" التطبيق نفسه (تطبيق الأندرويد / برنامج الكمبيوتر) — مش البرنامج اللي جوّاه، ده بيتحدّث لوحده من الموقع (update.js)
// الأندرويد: بنقارن رقم نسخة التطبيق المتسطّب بـ downloads/android-version.json، ولو فيه أحدث بنظهر شريط ينزّل الـ APK.
//   كل النسخ من 2026-12-01 متوقّعة بمفتاح ثابت، فالتحديث بيتسطّب فوق القديم من غير مسح. النسخ الأقدم (من غير @capacitor/app) لازم تتمسح مرة أخيرة.
// الكمبيوتر: النسخ الجديدة بتتحدّث لوحدها (electron-updater في main.js). النسخ القديمة (من غير tbNative.autoUpdate) بنقولهم ينزّلوا الجديدة مرة واحدة.
(function () {
    const RAW = 'https://github.com/tommybarber2027-arch/TOMMYBARBER/raw/main/downloads/';   // رابط برّه التطبيق: بيفتح في كروم وينزّل الملف
    const SNOOZE = 'tb_shell_upd_snooze';
    const snoozed = () => { try { return Date.now() < Number(localStorage.getItem(SNOOZE) || 0); } catch (e) { return false; } };
    const isAndroid = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android');
    function bar(msg, btn, url) {
        if (document.getElementById('shell-upd') || snoozed()) return;
        const d = document.createElement('div'); d.id = 'shell-upd';
        d.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:9998;background:#1a1405;border-top:2px solid #f0d27a;color:#f0d27a;font-weight:800;font-size:13px;padding:10px 12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;direction:rtl;text-align:center';
        const s = document.createElement('span'); s.textContent = msg; s.style.cssText = 'flex-basis:100%;line-height:1.6';
        const b = document.createElement('button'); b.type = 'button'; b.textContent = btn; b.style.cssText = 'background:linear-gradient(90deg,#b8892b,#f0d27a);color:#1a1405;border:0;border-radius:9px;padding:6px 14px;font-weight:800';
        b.onclick = () => { try { location.href = url; } catch (e) { } };
        const x = document.createElement('button'); x.type = 'button'; x.textContent = 'بعدين'; x.style.cssText = 'background:none;border:1px solid #f0d27a55;color:#f0d27a;border-radius:9px;padding:6px 12px;font-weight:700';
        x.onclick = () => { try { localStorage.setItem(SNOOZE, String(Date.now() + 12 * 3600000)); } catch (e) { } d.remove(); };
        d.append(s, b, x); document.body.appendChild(d);
    }
    async function json(name) { const r = await fetch('downloads/' + name + '?_=' + Date.now(), { cache: 'no-store' }); return r.ok ? r : null; }
    async function check() {
        try {
            if (isAndroid()) {
                const r = await json('android-version.json'); if (!r) return;   // لسه مفيش نسخة بالمفتاح الثابت
                const latest = await r.json(), C = window.Capacitor;
                if (!C.isPluginAvailable || !C.isPluginAvailable('App')) {   // نسخة قديمة (قبل المفتاح الثابت): لازم تتمسح مرة أخيرة
                    bar('فيه نسخة جديدة من التطبيق. المرة دي بس: امسح التطبيق الحالي الأول، ونزّل الجديد وسطّبه. بعد كده كل التحديثات هتتسطّب فوق بعض من غير مسح. بياناتك محفوظة على السحابة.', 'نزّل التطبيق الجديد', RAW + 'Fingo-Salon.apk?v=' + latest.code);
                    return;
                }
                const info = await C.Plugins.App.getInfo(), cur = Number(info && info.build) || 0;
                if (Number(latest.code) > cur) bar('فيه تحديث جديد لتطبيق Fingo Salon. نزّله ودوس "تحديث" (مش محتاج تمسح التطبيق).', 'نزّل التحديث', RAW + 'Fingo-Salon.apk?v=' + latest.code);
                return;
            }
            if (window.tbNative && !window.tbNative.autoUpdate) {   // برنامج كمبيوتر قديم مالوش تحديث تلقائي
                if (!(await json('latest.yml'))) return;
                bar('فيه نسخة جديدة من برنامج الكمبيوتر بتتحدّث لوحدها. نزّلها وسطّبها مرة واحدة (فوق القديمة، من غير مسح)، وبعد كده التحديثات هتيجي لوحدها.', 'نزّل البرنامج الجديد', RAW + 'Fingo-Salon-Setup.exe');
            }
        } catch (e) { }
    }
    setTimeout(check, 6000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
})();
