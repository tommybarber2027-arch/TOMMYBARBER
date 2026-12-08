// Skyden service worker — network-first so updates always show, cache only as offline fallback.
const CACHE = 'tommy-v191';
const FILES = ["./", "index.html", "manifest.webmanifest", "fingo-gold.webp", "logo-head.webp", "fingo-ink.webp", "icon-192.png", "icon-512.png", "tailwind.css", "base.css", "theme.css", "logo-gold.webp", "receipt-logo.webp", "core.js", "payroll.js", "pos.js", "invoices.js", "clients.js", "reports.js", "catalog.js", "staff.js", "users-settings.js", "names.js", "invoice-settings.js", "data-tools.js", "attendance.js", "finance.js", "drawer.js", "bookings.js", "archive.js", "partners.js", "signup.js", "trial.js", "daily.js", "offers.js", "queue.js", "backup.js", "localbk.js", "keep.js", "update.js", "appupdate.js", "prodx.js", "products.js", "bookpage.js", "extras.js", "growth.js", "accounts.js", "wheel.js", "photos.js", "payments.js", "chairs.js", "ficons.js", "branches.js", "install.html", "book.html", "app.js", "icons.js", "theme.js", "ui.js", "help.js", "support-chat.js", "presence.js", "reports2.js", "follow.js", "staffsignup.js", "shoppage.js", "apply.html", "shop.html", "staffself.js", "staffportal.html"];
self.addEventListener('install', e => {
  self.skipWaiting();
  // cache:'reload' عشان نتجاوز أي كاش HTTP قديم ونجيب النسخة الحقيقية الجديدة من السيرفر وقت التحديث، مش نسخة قديمة اتخزنت من قبل
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))).catch(() => {})));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
const EXT = /^https:\/\/(www\.gstatic\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
self.addEventListener('fetch', e => {
  const req = e.request;
  // مكتبات Firebase والخطوط: من الكاش أولاً (عشان البرنامج يشتغل أوفلاين) وتتحدّث في الخلفية
  if (req.method === 'GET' && EXT.test(req.url)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin) || req.url.includes('/downloads/')) return;
  // طلبات فحص التحديث (?_=timestamp) ما ينفعش نخزنها في الكاش - كل شوية هتتعمل بتايم ستامب مختلف وهتضخّم الكاش من غير فايدة
  const skipCache = /[?&]_=/.test(req.url);
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then(res => { if (!skipCache) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
      // أوفلاين: الملفات متخزّنة في الكاش بالاسم بس من غير ?v=... (نسخة الكاش-باستينج)، فلازم نتجاهل الـ query string وإحنا بندور عليها، وإلا كل ملف فيه ?v= هيفشل ويرجع صفحة index.html بدل الملف نفسه. وصفحة index.html نفسها بترجع كـ fallback بس للتنقل (فتح الصفحة)، مش بديل عن ملف .js/.css ناقص فعلاً من الكاش - عشان لو حصل خطأ وملف ضاع، يبين خطأ واضح بدل ما يتعمل parse للـ HTML كـ JS
      .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
