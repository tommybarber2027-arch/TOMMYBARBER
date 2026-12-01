// Local test (Edge + Playwright, Firebase replaced by a stub) for the v12.26 sign-in changes. Usage: node test-login.js <repo dir>
//  1) new device: the login box asks for the e-mail; signing in stores the e-mail but NEVER the password
//  2) old device that still had tb_sync_pass: signs in once and the stored password is deleted
//  3) device with a saved Firebase session: connects with no password at all
//  4) saved session gone: back to the e-mail/password screen, local data kept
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
// Firebase stub: auth with a configurable persisted session; database refs that never deliver data (enough for the gate logic)
const stub = (cfg) => {
  window.__log = [];
  const user = cfg.session ? { uid: 'U1', email: cfg.session } : null;
  const ref = p => ({ on: () => { window.__log.push('on:' + p); }, once: () => new Promise(() => { }), child: c => ref(p + '/' + c), set: () => Promise.resolve(), update: () => Promise.resolve(), remove: () => Promise.resolve() });
  window.firebase = {
    apps: [1], initializeApp: () => { },
    database: Object.assign(() => ({ ref }), { ServerValue: { TIMESTAMP: 0 } }),
    auth: () => ({
      currentUser: user,
      onAuthStateChanged: cb => { setTimeout(() => cb(user), 50); return () => { }; },
      signInWithEmailAndPassword: (e, p) => { window.__log.push('signIn:' + e); return p === 'good-pass' ? Promise.resolve({ user: { uid: 'U1', email: e } }) : Promise.reject({ code: 'auth/invalid-credential' }); },
      signOut: () => Promise.resolve(), sendPasswordResetEmail: () => Promise.resolve()
    })
  };
  for (const [k, v] of Object.entries(cfg.ls || {})) localStorage.setItem(k, v);
};
(async () => {
  await new Promise(r => srv.listen(8769, r));
  const browser = await chromium.launch({ channel: 'msedge' }); const out = {};
  const ctxFor = async (cfg) => { const ctx = await browser.newContext({ serviceWorkers: 'block' }); await ctx.route(/gstatic\.com|googleapis|firebaseio|google-analytics|googletagmanager/, r => r.abort()); await ctx.addInitScript(stub, cfg); return ctx; };
  // 1) new device
  { const ctx = await ctxFor({}); const page = await ctx.newPage(); await page.goto('http://localhost:8769/'); await page.waitForTimeout(2500);
    out.newDevicePlaceholder = await page.evaluate(() => document.getElementById('lg-user').placeholder);
    await page.fill('#lg-user', 'owner@example.com'); await page.fill('#lg-pass', 'good-pass'); await page.evaluate(() => submitLogin());
    await page.waitForTimeout(100);
    out.newDeviceStored = await page.evaluate(() => ({ email: localStorage.getItem('tb_sync_email'), pass: localStorage.getItem('tb_sync_pass') }));
    out.newDeviceSignedIn = await page.evaluate(() => window.__log.includes('signIn:owner@example.com'));
    await ctx.close(); }
  // 1b) wrong password
  { const ctx = await ctxFor({}); const page = await ctx.newPage(); await page.goto('http://localhost:8769/'); await page.waitForTimeout(2500);
    await page.fill('#lg-user', 'owner@example.com'); await page.fill('#lg-pass', 'bad'); await page.evaluate(() => submitLogin()); await page.waitForTimeout(400);
    out.wrongPassMessage = await page.evaluate(() => (document.getElementById('pin-lock-msg') || {}).textContent || '');
    out.wrongPassNothingStored = await page.evaluate(() => !localStorage.getItem('tb_sync_email') && !localStorage.getItem('tb_sync_pass'));
    await ctx.close(); }
  // 2) old device with a stored password
  { const ctx = await ctxFor({ ls: { tb_sync_email: 'owner@example.com', tb_sync_pass: 'good-pass', tb_linked_ok: '1' } }); const page = await ctx.newPage(); await page.goto('http://localhost:8769/'); await page.waitForTimeout(2500);
    out.oldDevicePassDeleted = await page.evaluate(() => localStorage.getItem('tb_sync_pass') === null);
    out.oldDeviceConnected = await page.evaluate(() => cloudAuthed === true && window.__log.some(x => x.startsWith('on:')));
    await ctx.close(); }
  // 3) saved session, no password anywhere
  { const ctx = await ctxFor({ session: 'owner@example.com', ls: { tb_sync_email: 'owner@example.com', tb_linked_ok: '1' } }); const page = await ctx.newPage(); await page.goto('http://localhost:8769/'); await page.waitForTimeout(2500);
    out.sessionConnectsNoPassword = await page.evaluate(() => cloudAuthed === true && !window.__log.some(x => x.startsWith('signIn:')) && window.__log.some(x => x.startsWith('on:')));
    await ctx.close(); }
  // 4) session gone
  { const ctx = await ctxFor({ session: null, ls: { tb_sync_email: 'owner@example.com', tb_linked_ok: '1', tommy_barber_v8_state: '' } }); const page = await ctx.newPage(); await page.goto('http://localhost:8769/'); await page.waitForTimeout(2500);
    out.sessionGoneAsksLogin = await page.evaluate(() => gateOn === true && localStorage.getItem('tb_linked_ok') === null && document.getElementById('lg-user').placeholder === 'الإيميل');
    out.sessionGoneKeepsEmail = await page.evaluate(() => localStorage.getItem('tb_sync_email') === 'owner@example.com');
    await ctx.close(); }
  console.log(JSON.stringify(out, null, 1));
  const ok = out.newDevicePlaceholder === 'الإيميل' && out.newDeviceStored.email === 'owner@example.com' && out.newDeviceStored.pass === null && out.newDeviceSignedIn
    && /غير صحيحة/.test(out.wrongPassMessage) && out.wrongPassNothingStored && out.oldDevicePassDeleted && out.oldDeviceConnected && out.sessionConnectsNoPassword && out.sessionGoneAsksLogin && out.sessionGoneKeepsEmail;
  await browser.close(); srv.close(); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
