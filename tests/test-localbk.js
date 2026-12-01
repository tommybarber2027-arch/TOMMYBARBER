// Local test: the device-folder backup (localbk.js) must NOT write the empty default state of a
// fresh/never-pulled device over the real files, and must write once the salon data is pulled.
// Simulates the Windows desktop app (window.tbNative). Usage: node test-localbk.js <repo dir>
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = process.argv[2];
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json' };
const srv = http.createServer((q, s) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
(async () => {
  await new Promise(r => srv.listen(8766, r));
  const browser = await chromium.launch({ channel: 'msedge' });
  const ctx = await browser.newContext({ serviceWorkers: 'block' });   // fresh profile = brand-new device
  await ctx.route(/gstatic\.com|googleapis|firebaseio|google-analytics|googletagmanager/, r => r.abort());
  await ctx.addInitScript(() => {
    window.__writes = [];
    window.tbNative = { dir: async () => 'D:\\TOMMY', pick: async () => null, list: async () => [], remove: async () => true,
      write: async (p, t) => { window.__writes.push({ p, n: (JSON.parse(t).invoices || []).length }); return true; } };
  });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8766/'); await page.waitForTimeout(6000);   // lbInit runs at 3s, would write at ~3.3s
  const out = {};
  out.freshDeviceWrites = await page.evaluate(() => window.__writes.length);
  out.freshDeviceWroteNothing = out.freshDeviceWrites === 0;
  // the salon's data arrives from the cloud
  await page.evaluate(() => { const r = JSON.parse(JSON.stringify(appState)); r.invoices = [Object.assign({}, (appState.invoices || [])[0] || {}, { id: 501, date: '2026-12-01', total: 100, items: [] })]; r._ts = Date.now(); applyRemote(r); });
  await page.waitForTimeout(17000);   // retry timer is 15s
  out.afterPull = await page.evaluate(() => window.__writes.map(w => w.p + ' (' + w.n + ' inv)'));
  out.wroteDailyAfterPull = out.afterPull.some(p => /^daily\/salon-.*\(1 inv\)$/.test(p));
  out.wroteInvoiceAfterPull = out.afterPull.some(p => /^invoices\/2026-12\/501\.json/.test(p));
  console.log(JSON.stringify(out, null, 1)); console.log('page errors:', errs.length ? errs : 'none');
  await browser.close(); srv.close();
  process.exit(out.freshDeviceWroteNothing && out.wroteDailyAfterPull && out.wroteInvoiceAfterPull ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
