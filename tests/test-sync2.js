// Local test (Edge + Playwright, Firebase stubbed) for v12.24 sync fixes. Usage: node test-sync2.js <repo dir>
//  1) two devices saved invoice #N at the same time -> merge keeps BOTH (local one renumbered)
//  2) every push carries _prev = the cloud copy it was built on
//  3) push refused because another device pushed first -> no "update the app" dialog, waits for merge
//  4) push refused for a real reason (old version) -> dialog shown
//  5) cloud copy without users -> the device keeps its real users/passwords (no default password)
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
  await new Promise(r => srv.listen(8767, r));
  const browser = await chromium.launch({ channel: 'msedge' });
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.route(/gstatic\.com|googleapis|firebaseio|google-analytics|googletagmanager/, r => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('http://localhost:8767/'); await page.waitForTimeout(2500);
  const res = await page.evaluate(async () => {
    const out = {}, tick = (n = 1) => new Promise(r => setTimeout(r, 60 * n));
    const inv = (id, uid, total) => Object.assign({}, (appState.invoices || [])[0] || {}, { id, uid, total, date: '2026-12-01', time: '10:00', items: [] });
    // 1) same number on two devices
    const base = JSON.parse(JSON.stringify(appState)); base.invoices = [inv(35, 'x35', 50)]; base._ts = 1000;
    const r = JSON.parse(JSON.stringify(base)); r.invoices = [inv(36, 'devA', 100)].concat(r.invoices); r._ts = 2000;   // device A (already in cloud)
    const l = JSON.parse(JSON.stringify(base)); l.invoices = [inv(36, 'devB', 200)].concat(l.invoices); l._ts = 1500;   // this device B
    const m = mergeStates(r, l), ids = m.invoices.map(i => i.id + ':' + i.total).sort();
    out.mergeIds = ids.join(',');
    out.bothInvoicesKept = m.invoices.some(i => i.total === 100) && m.invoices.some(i => i.total === 200) && m.invoices.length === 3;
    out.localRenumbered = m.invoices.some(i => i.total === 200 && i.id === 37 && i.renumberedFrom === 36);
    out.sameInvoiceEditNotDuplicated = mergeStates(Object.assign({}, r, { _ts: 3000 }), Object.assign({}, r, { invoices: r.invoices.map(i => i.id === 36 ? Object.assign({}, i, { total: 120 }) : i), _ts: 2500 })).invoices.length === 2;
    // 2) + 3) + 4) push path with a stubbed cloud
    let written = null, cloudTs = 5000, refuse = false;
    const sets = [];
    cloudRef = { child: () => ({ once: () => Promise.resolve({ val: () => cloudTs }) }),
      set: s => { sets.push(s); if (refuse) return Promise.reject({ code: 'PERMISSION_DENIED' }); written = s; cloudTs = s._ts; return Promise.resolve(); } };
    cloudSynced = true; cloudOnline = true; startedVirgin = false; localStorage.setItem('tb_pulled', '1'); localStorage.setItem('tb_base', '5000'); appState._ts = 5000;
    window.firebase = { auth: () => ({ currentUser: { uid: 'u1' } }) };
    saveState(); await tick(3);
    out.pushHasPrev = !!written && written._prev === 5000 && written._ts > 5000;
    // another device pushed 7000 between our check and our set -> refused
    let dialogs = 0; const ab = askBox; askBox = function () { dialogs++; };
    refuse = true; cloudTs = 5000; localStorage.setItem('tb_base', String(written._ts)); appState._ts = written._ts;
    cloudRef.child = () => ({ once: () => Promise.resolve({ val: () => (sets.length > 1 ? 7000 : Number(localStorage.getItem('tb_base'))) }) });
    saveState(); await tick(4);
    out.conflictNoUpdateDialog = dialogs === 0 && sets.length >= 2;
    out.conflictStaysDirty = isDirty();
    // real refusal (old version): cloud _ts still equals our base
    cloudRef.child = () => ({ once: () => Promise.resolve({ val: () => Number(localStorage.getItem('tb_base')) }) });
    pushDenied = false; saveState(); await tick(4);
    out.realDenialShowsDialog = dialogs === 1;
    askBox = ab; refuse = false;
    // 5) cloud copy without users
    const realUsers = JSON.stringify(appState.users);
    const noUsers = JSON.parse(JSON.stringify(appState)); delete noUsers.users; noUsers._ts = 9000;
    applyRemote(noUsers);
    out.keptRealUsers = JSON.stringify(appState.users) === realUsers;
    return out;
  });
  console.log(JSON.stringify(res, null, 1)); console.log('page errors:', errs.length ? errs : 'none');
  await browser.close(); srv.close();
  process.exit(Object.entries(res).filter(([k]) => k !== 'mergeIds').every(([, v]) => v === true) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
