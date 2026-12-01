// Local test for appupdate.js (Edge + Playwright). Usage: node test-appupdate.js <repo dir>
// Simulates: old Android app (no App plugin), new Android app older/equal to the published build, old/new Windows app.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = process.argv[2];
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json' };
const srv = http.createServer((q, s) => {
  const u = q.url.split('?')[0];
  if (u === '/downloads/android-version.json') { s.writeHead(200, { 'content-type': 'application/json' }); return s.end('{"code":1005,"name":"1.0.1005"}'); }
  if (u === '/downloads/latest.yml') { s.writeHead(200); return s.end('version: 1.1.5\n'); }
  let p = decodeURIComponent(u); if (p === '/') p = '/index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
const cases = {
  androidOld: () => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', isPluginAvailable: () => false, Plugins: {} }; },
  androidNewOutdated: () => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', isPluginAvailable: n => n === 'App', Plugins: { App: { getInfo: async () => ({ build: '1004' }) } } }; },
  androidNewCurrent: () => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', isPluginAvailable: n => n === 'App', Plugins: { App: { getInfo: async () => ({ build: '1005' }) } } }; },
  desktopOld: () => { window.tbNative = { dir: async () => '' }; },
  desktopNew: () => { window.tbNative = { dir: async () => '', autoUpdate: true }; },
  browser: () => { },
};
const expect = { androidOld: /امسح التطبيق الحالي/, androidNewOutdated: /مش محتاج تمسح/, androidNewCurrent: null, desktopOld: /برنامج الكمبيوتر/, desktopNew: null, browser: null };
(async () => {
  await new Promise(r => srv.listen(8768, r));
  const browser = await chromium.launch({ channel: 'msedge' }); const out = {}; let ok = true;
  for (const [name, init] of Object.entries(cases)) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.route(/gstatic\.com|googleapis|firebaseio|google-analytics|googletagmanager/, r => r.abort());
    await ctx.addInitScript(init);
    const page = await ctx.newPage(); await page.goto('http://localhost:8768/'); await page.waitForTimeout(7500);
    const t = await page.evaluate(() => { const d = document.getElementById('shell-upd'); return d ? d.textContent : null; });
    const pass = expect[name] ? !!(t && expect[name].test(t)) : t === null;
    out[name] = (pass ? 'PASS ' : 'FAIL ') + (t ? t.slice(0, 60) : '(no bar)'); ok = ok && pass; await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1)); await browser.close(); srv.close(); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
