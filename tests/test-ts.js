// Local test for the clock-skew-safe _ts stamping (core.js) and the restore upload fix (backup.js).
// Usage: node test-ts.js <repo dir>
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
  await new Promise(r => srv.listen(8765, r));
  const browser = await chromium.launch({ channel: 'msedge' });   // installed Edge, a separate temp profile (no download needed)
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.route(/gstatic\.com|googleapis|firebaseio|google-analytics|googletagmanager/, r => r.abort());
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8765/'); await page.waitForTimeout(2500);
  const res = await page.evaluate(async () => {
    const out = {};
    const H = 3600e3, B = Date.now() + H;            // cloud copy stamped by a device whose clock is 1h AHEAD
    // stub the cloud: _ts in the cloud = B, capture whatever pushCloud writes
    let written = null;
    cloudRef = { child: () => ({ once: () => Promise.resolve({ val: () => B }) }), set: s => { written = s; return Promise.resolve(); } };
    cloudSynced = true; startedVirgin = false; localStorage.setItem('tb_pulled', '1');
    window.firebase = { auth: () => ({ currentUser: { uid: 'u1' } }) };   // bkUid() reads this
    const tick = () => new Promise(r => setTimeout(r, 50));

    // 1) normal edit on this device (correct clock) after pulling B: stamp must beat B
    localStorage.setItem('tb_base', String(B)); appState._ts = B;
    saveState(); await tick();
    out.editStamp = appState._ts > B; out.editPushed = !!written && written._ts > B;

    // 2) pending edits stamped with a clock that was BEHIND (or by an old build): push must lift the stamp above base
    written = null; localStorage.setItem('tb_base', String(B + 10)); appState._ts = B - H; localStorage.setItem('tb_dirty', '1');
    pushCloud(); await tick();
    out.stalePendingLifted = !!written && written._ts > B + 10;

    // 3) restore from a backup: restored data must be saved AND pushed with a stamp newer than the cloud
    written = null; localStorage.setItem('tb_base', String(B + 20)); appState._ts = B + 20;
    const backup = JSON.parse(JSON.stringify(appState)); backup._ts = 1; backup.barbers = [Object.assign({}, (appState.barbers || [])[0] || {}, { id: 'bk1', name: 'RESTORED' })];   // a real-shaped snapshot
    askBox = (t, h, yes) => yes(); bkSnapshot = async () => true; bkRender = () => { };
    db = { ref: p => ({ once: () => Promise.resolve({ val: () => (String(p).startsWith('backups_s') ? backup : null) }), set: () => Promise.resolve(), remove: () => Promise.resolve() }) };
    await bkRestore('2026-11-30'); await tick(); await tick();
    if (!written) { const ok = document.getElementById('ask-ok') || [...document.querySelectorAll('button')].find(b => /استرجع/.test(b.textContent)); out._dialog = !!ok; if (ok) ok.click(); for (let i = 0; i < 10; i++) await tick(); }
    out._toasts = (document.getElementById('toast-container') || {}).textContent || '';
    try { renderAll(); out._renderAll = 'ok'; } catch (e) { out._renderAll = String(e && e.stack || e).slice(0, 400); }
    out._appStateRestored =(appState.barbers || []).some(b => b.name === 'RESTORED');
    out.restorePushed = !!written && written._ts > B + 20 && (written.barbers || []).some(b => b.name === 'RESTORED');
    out.restoreKeptUsers = !!written && Array.isArray(written.users) && written.users.length > 0;
    return out;
  });
  console.log(JSON.stringify(res, null, 1));
  console.log('page errors:', errs.length ? errs : 'none');
  await browser.close(); srv.close();
  process.exit(Object.values(res).every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
