// Runs the same write scenarios against the OLD (live) and NEW rules on the local RTDB emulator.
// Usage: node test-rules.js <old.rules.json> <new.rules.json>   (emulator must be on 127.0.0.1:9000)
const fs = require('fs');
const B = 'http://127.0.0.1:9000', NS = 'rulestest';
const OWNER = { uid: 'fady', token: { email: 'salon@tommy.com' } };
const SALON = { uid: 'u1', token: { email: 'h123@salon.example.com' } };
const OTHER = { uid: 'u2', token: { email: 'h999@salon.example.com' } };
const url = (p, auth) => `${B}/${p}.json?ns=${NS}` + (auth ? '&auth_variable_override=' + encodeURIComponent(JSON.stringify(auth)) : '');
const H = { Authorization: 'Bearer owner' };
const adminPut = (p, v) => fetch(url(p), { method: 'PUT', headers: H, body: JSON.stringify(v) });
const as = async (auth, method, p, v) => { const r = await fetch(url(p, auth), { method, headers: H, body: v === undefined ? undefined : JSON.stringify(v) }); return r.ok ? 'ALLOW' : 'DENY'; };
const setRules = async f => { const r = await fetch(`${B}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: H, body: fs.readFileSync(f, 'utf8') }); if (!r.ok) throw new Error('rules rejected: ' + await r.text()); };
const node = (ts, ver = 143, extra = {}) => Object.assign({ _ts: ts, _prev: 100, appVer: ver, salonInfo: { name: 'x' } }, extra);   // _prev 100 = built on the stored copy (stored _ts is 100 in most cases)
const FUT = Date.now() + 30 * 864e5, PAST = Date.now() - 864e5;

const cases = [
  // [name, setup(), action()]
  ['v8: first write (empty node)', async () => adminPut('tommy_barber_v8', null), () => as(OWNER, 'PUT', 'tommy_barber_v8', node(100))],
  ['v8: newer _ts', async () => adminPut('tommy_barber_v8', node(100)), () => as(OWNER, 'PUT', 'tommy_barber_v8', node(200))],
  ['v8: SAME _ts (retry)', async () => adminPut('tommy_barber_v8', node(100)), () => as(OWNER, 'PUT', 'tommy_barber_v8', node(100))],
  ['v8: OLDER _ts (stale device)', async () => adminPut('tommy_barber_v8', node(100)), () => as(OWNER, 'PUT', 'tommy_barber_v8', node(50))],
  ['v8: write without _ts', async () => adminPut('tommy_barber_v8', node(100)), () => as(OWNER, 'PUT', 'tommy_barber_v8', { appVer: 141 })],
  ['v8: old cloud node has no _ts yet', async () => adminPut('tommy_barber_v8', { appVer: 140, x: 1 }), () => as(OWNER, 'PUT', 'tommy_barber_v8', node(5))],
  ['v8: too-old appVer (existing rule)', async () => adminPut('tommy_barber_v8', node(100)), () => as(OWNER, 'PUT', 'tommy_barber_v8', node(200, 40))],
  ['v8: other account', async () => adminPut('tommy_barber_v8', node(100)), () => as(SALON, 'PUT', 'tommy_barber_v8', node(200))],
  ['v8: child write (no _ts change)', async () => adminPut('tommy_barber_v8', node(100)), () => as(OWNER, 'PUT', 'tommy_barber_v8/salonInfo/name', 'y')],
  ['salon: signup create (empty)', async () => { await adminPut('salons/u1', null); await adminPut('signups/u1', null); }, () => as(SALON, 'PUT', 'salons/u1', node(100))],
  ['salon: active, newer _ts', async () => { await adminPut('salons/u1', node(100)); await adminPut('signups/u1', { name: 'n', createdAt: 1, activeUntil: FUT }); }, () => as(SALON, 'PUT', 'salons/u1', node(200))],
  ['salon: active, SAME _ts', async () => { await adminPut('salons/u1', node(100)); await adminPut('signups/u1', { name: 'n', createdAt: 1, activeUntil: FUT }); }, () => as(SALON, 'PUT', 'salons/u1', node(100))],
  ['salon: active, OLDER _ts', async () => { await adminPut('salons/u1', node(100)); await adminPut('signups/u1', { name: 'n', createdAt: 1, activeUntil: FUT }); }, () => as(SALON, 'PUT', 'salons/u1', node(50))],
  ['salon: expired (existing rule)', async () => { await adminPut('salons/u1', node(100)); await adminPut('signups/u1', { name: 'n', createdAt: 1, activeUntil: PAST }); }, () => as(SALON, 'PUT', 'salons/u1', node(200))],
  ['salon: another salon writes it', async () => { await adminPut('salons/u1', node(100)); await adminPut('signups/u1', { name: 'n', createdAt: 1, activeUntil: FUT }); }, () => as(OTHER, 'PUT', 'salons/u1', node(200))],
  ['v8: CAS: built on an OLD cloud copy (_prev stale)', async () => adminPut('tommy_barber_v8', node(100)), () => as(OWNER, 'PUT', 'tommy_barber_v8', node(300, 143, { _prev: 90 }))],
  ['v8: CAS: no _prev (build <=142)', async () => adminPut('tommy_barber_v8', node(100)), () => as(OWNER, 'PUT', 'tommy_barber_v8', { _ts: 300, appVer: 143 })],
  ['salon: CAS: _prev stale', async () => { await adminPut('salons/u1', node(100)); await adminPut('signups/u1', { name: 'n', createdAt: 1, activeUntil: FUT }); }, () => as(SALON, 'PUT', 'salons/u1', node(300, 143, { _prev: 90 }))],
  ['trial: salon in 3-day trial edits', async () => { await adminPut('salons/u1', node(100)); await adminPut('signups/u1', { name: 'n', createdAt: 1, trialEnds: Date.now() + 2 * 864e5 }); }, () => as(SALON, 'PUT', 'salons/u1', node(200))],
  ['trial: trial over, never activated', async () => { await adminPut('salons/u1', node(100)); await adminPut('signups/u1', { name: 'n', createdAt: 1, trialEnds: Date.now() - 1000 }); }, () => as(SALON, 'PUT', 'salons/u1', node(200))],
  ['trial: stopped by owner during trial', async () => { await adminPut('salons/u1', node(100)); await adminPut('signups/u1', { name: 'n', createdAt: 1, trialEnds: Date.now() + 2 * 864e5, activeUntil: 1 }); }, () => as(SALON, 'PUT', 'salons/u1', node(200))],
  ['signup: record with 3-day trial', async () => adminPut('signups/u1', null), () => as(SALON, 'PUT', 'signups/u1', { name: 'n', createdAt: Date.now(), trialEnds: Date.now() + 3 * 864e5 })],
  ['signup: record with 30-day trial', async () => adminPut('signups/u1', null), () => as(SALON, 'PUT', 'signups/u1', { name: 'n', createdAt: Date.now(), trialEnds: Date.now() + 30 * 864e5 })],
  ['owner: activates 10 days', async () => adminPut('signups/u1', { name: 'n', createdAt: 1 }), () => as(OWNER, 'PUT', 'signups/u1/activeUntil', Date.now() + 10 * 864e5)],
  ['owner: stop (activeUntil=1)', async () => adminPut('signups/u1', { name: 'n', createdAt: 1 }), () => as(OWNER, 'PUT', 'signups/u1/activeUntil', 1)],
  ['salon: tries to activate itself', async () => adminPut('signups/u1', { name: 'n', createdAt: 1 }), () => as(SALON, 'PUT', 'signups/u1/activeUntil', Date.now() + 365 * 864e5)],
  ['salon: owner deletes salon', async () => adminPut('salons/u1', node(100)), () => as(OWNER, 'DELETE', 'salons/u1')],
  ['salon: owner multi-path delete', async () => { await adminPut('salons/u1', node(100)); await adminPut('signups/u1', { name: 'n', createdAt: 1 }); await adminPut('invoices_s/u1', { a: 1 }); }, () => as(OWNER, 'PATCH', '', { 'salons/u1': null, 'signups/u1': null, 'invoices_s/u1': null })],
  ['backups_s: salon writes snapshot', async () => adminPut('backups_s/u1', null), () => as(SALON, 'PUT', 'backups_s/u1/2026-12-01', node(1))],
  ['invoices_s: salon mirrors invoice', async () => adminPut('invoices_s/u1', null), () => as(SALON, 'PATCH', 'invoices_s/u1', { i1: { id: 1 } })],
];

(async () => {
  const [oldF, newF] = process.argv.slice(2), res = {};
  for (const [label, f] of [['old', oldF], ['new', newF]]) {
    await setRules(f); res[label] = [];
    for (const [name, setup, act] of cases) { await setup(); res[label].push(await act()); }
  }
  let changed = 0;
  cases.forEach(([name], i) => { const o = res.old[i], n = res.new[i], d = o !== n; if (d) changed++; console.log((d ? '* ' : '  ') + name.padEnd(40) + ' old=' + o.padEnd(5) + ' new=' + n); });
  console.log('\nrows that changed: ' + changed);
})().catch(e => { console.error(e); process.exit(2); });
