// Skyden service worker — network-first so updates always show, cache only as offline fallback.
const CACHE = 'tommy-v158';
const FILES = ["./", "index.html", "manifest.webmanifest", "fingo-gold.webp", "logo-head.webp", "fingo-ink.webp", "icon-192.png", "icon-512.png", "tailwind.css", "base.css", "theme.css", "logo-gold.webp", "receipt-logo.webp", "core.js", "payroll.js", "pos.js", "invoices.js", "clients.js", "reports.js", "catalog.js", "staff.js", "users-settings.js", "names.js", "invoice-settings.js", "data-tools.js", "attendance.js", "finance.js", "drawer.js", "bookings.js", "archive.js", "partners.js", "signup.js", "trial.js", "daily.js", "offers.js", "queue.js", "backup.js", "localbk.js", "keep.js", "update.js", "appupdate.js", "prodx.js", "products.js", "bookpage.js", "extras.js", "growth.js", "accounts.js", "wheel.js", "photos.js", "payments.js", "chairs.js", "ficons.js", "branches.js", "install.html", "book.html", "app.js", "icons.js", "theme.js", "ui.js", "help.js", "support-chat.js", "presence.js", "reports2.js"];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES).catch(() => {})));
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
  // Ù…ÙƒØªØ¨Ø§Øª Firebase ÙˆØ§Ù„Ø®Ø·ÙˆØ·: Ù…Ù† Ø§Ù„ÙƒØ§Ø´ Ø£ÙˆÙ„Ø§Ù‹ (Ø¹Ø´Ø§Ù† Ø§Ù„Ø¨Ø±Ù†Ø§Ù…Ø¬ ÙŠØ´ØªØºÙ„ Ø£ÙˆÙÙ„Ø§ÙŠÙ†) ÙˆØªØªØ­Ø¯Ù‘Ø« ÙÙŠ Ø§Ù„Ø®Ù„ÙÙŠØ©
  if (req.method === 'GET' && EXT.test(req.url)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin) || req.url.includes('/downloads/')) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res; })
      .catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});
