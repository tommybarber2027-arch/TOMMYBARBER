// ===================== عجلة الحظ: لفة ترحيب لكل عميل جديد + لفة كل 100 نقطة =====================
const WH_DEF = [
    { id: 'coffee', n: 'كوباية قهوة', w: 22, c: '#8b5a2b', e: '☕' }, { id: 'dryer', n: 'استشوار مجاني', w: 16, c: '#2f7f9d', e: '💨' },
    { id: 'mask', n: 'ماسك وش', w: 16, c: '#4f8a4b', e: '🧖' }, { id: 'd10', n: 'خصم 10%', w: 18, c: '#b8962a', e: '🏷️' },
    { id: 'luck', n: 'حظ أوفر المرة الجاية', w: 18, c: '#4a4a4a', e: '🍀' }, { id: 'd20', n: 'خصم 20%', w: 5, c: '#b8531f', e: '🔥' },
    { id: 'cut', n: 'حلاقة مجانية', w: 3, c: '#a01f3d', e: '💈' }, { id: 'full', n: 'شعر ودقن مجاني', w: 2, c: '#6b2fa0', e: '👑' }];
function whPrizes() { const o = (appState.wheelCfg || {}); return WH_DEF.map(p => ({ ...p, w: o[p.id] !== undefined ? Number(o[p.id]) : p.w })); }
function whData() { const w = appState.wheel = appState.wheel || { welcome: {}, wins: [] }; w.welcome = w.welcome || {}; w.wins = w.wins || []; return w; }
function whSpins(phone) {
    const i = gwClientInfo(phone), w = whData(), welcome = i.visits > 0 && !w.welcome[phone], pts = gwPoints(phone, i.spent);
    return { welcome, pts, n: (welcome ? 1 : 0) + Math.floor(pts / gwLoy().pts) };
}
function whPick() {
    const P = whPrizes(), tot = P.reduce((s, p) => s + Math.max(0, p.w), 0) || 1, r = (crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * tot; let a = 0;
    for (let i = 0; i < P.length; i++) { a += Math.max(0, P[i].w); if (r < a) return i; } return P.length - 1;
}
function whSvg(P) {
    const n = P.length, R = 150, C = 160, step = 360 / n, pt = (a, r) => { const t = (a - 90) * Math.PI / 180; return [C + r * Math.cos(t), C + r * Math.sin(t)]; };
    return P.map((p, i) => { const a0 = i * step, a1 = (i + 1) * step, [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), [tx, ty] = pt(a0 + step / 2, R * 0.66), mid = a0 + step / 2;
        return `<path d="M${C} ${C} L${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1} Z" fill="${p.c}" stroke="#0B0A08" stroke-width="2"/><g transform="translate(${C} ${C}) rotate(${mid - 90 + (mid > 180 ? 180 : 0)})"><text direction="ltr" x="${mid > 180 ? -34 : 34}" y="5" text-anchor="${mid > 180 ? 'end' : 'start'}" font-size="12" font-weight="800" fill="#fff" stroke="#000" stroke-width=".5" paint-order="stroke">${mid > 180 ? `‫${p.n.length > 16 ? p.n.split(' ').slice(0, 2).join(' ') : p.n}‬ ${p.e}` : `${p.e} ‫${p.n.length > 16 ? p.n.split(' ').slice(0, 2).join(' ') : p.n}‬`}</text></g>`; }).join('');
}
let whBusy = false;
function whOpen(phone) {
    if (typeof featOff === 'function' && featOff('wheel')) return;
    const s = whSpins(phone), i = gwClientInfo(phone); if (s.n < 1) { showToast('لا توجد لفات متاحة لهذا العميل', 'error'); return; }
    document.getElementById('wh-box')?.remove(); const P = whPrizes(), d = document.createElement('div'); d.id = 'wh-box';
    d.style.cssText = 'position:fixed;inset:0;z-index:160;background:radial-gradient(circle at 50% 30%,#2a2108,#000 70%);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto';
    d.innerHTML = `<div style="width:100%;max-width:380px;text-align:center"><div style="color:#d4af37;font-weight:900;font-size:20px">🎡 عجلة الحظ</div><div style="color:#cfc7ad;font-size:13px;margin:2px 0 10px">${esc(i.name || phone)} • ${s.welcome ? 'لفة ترحيب 🎁' : 'من نقاط الولاء'} • متاح ${s.n} لفة</div>
    <div style="position:relative;width:min(320px,86vw);aspect-ratio:1;margin:auto"><div style="position:absolute;top:-6px;left:50%;transform:translateX(-50%);z-index:3;width:0;height:0;border-left:13px solid transparent;border-right:13px solid transparent;border-top:26px solid #fff;filter:drop-shadow(0 2px 4px #000)"></div>
    <svg id="wh-svg" viewBox="0 0 320 320" style="width:100%;height:100%;transition:transform 5s cubic-bezier(.12,.65,.1,1);filter:drop-shadow(0 0 18px #d4af3755)"><circle cx="160" cy="160" r="156" fill="#d4af37"/>${whSvg(P)}<circle cx="160" cy="160" r="22" fill="#0B0A08" stroke="#d4af37" stroke-width="4"/></svg></div>
    <div id="wh-res" style="min-height:64px;margin:12px 0;color:#fff;font-weight:900;font-size:18px"></div>
    <button id="wh-go" style="width:100%;background:linear-gradient(135deg,#f0d77a,#d4af37);color:#000;font-weight:900;border:0;border-radius:14px;padding:14px;font-size:17px">لفّ العجلة</button>
    <button onclick="document.getElementById('wh-box').remove();renderClientsTable&&renderClientsTable()" style="margin-top:10px;color:#9b9582;background:none;border:0">إغلاق</button></div>`;
    document.body.appendChild(d);
    document.getElementById('wh-go').onclick = () => {
        if (whBusy) return; const s2 = whSpins(phone); if (s2.n < 1) return; whBusy = true; const idx = whPick(), w = whData(), n = P.length, step = 360 / n;
        if (s2.welcome) w.welcome[phone] = true; else { appState.loyaltyUsed = appState.loyaltyUsed || {}; appState.loyaltyUsed[phone] = (appState.loyaltyUsed[phone] || 0) + gwLoy().pts; }
        const win = { id: 'w' + Date.now().toString(36), phone, name: i.name || '', pid: P[idx].id, prize: P[idx].n, at: new Date().toISOString(), by: currentUser ? currentUser.displayName : '', given: P[idx].id === 'luck' };
        w.wins.unshift(win); logAudit(`عجلة الحظ: ${i.name || phone} كسب ${P[idx].n}`); saveState();
        const rot = 360 * 6 + (360 - (idx * step + step / 2)) + (Math.random() * (step * 0.6) - step * 0.3); const svg = document.getElementById('wh-svg'); svg.style.transform = `rotate(${rot}deg)`;
        document.getElementById('wh-go').style.display = 'none';
        setTimeout(() => { whBusy = false; const r = document.getElementById('wh-res'); if (!r) return; r.innerHTML = P[idx].id === 'luck' ? `🍀 حظ أوفر المرة الجاية!` : `<span style="font-size:34px">${P[idx].e}</span><br><span style="color:#d4af37">كسبت: ${P[idx].n}</span>`; const left = whSpins(phone).n; const b = document.getElementById('wh-go'); if (left > 0) { b.style.display = ''; b.textContent = `لفّ تاني (${left})`; } }, 5300);
    };
}
function whGifts(phone) {
    const list = whData().wins.filter(x => x.phone === phone && !x.given); if (!list.length) { showToast('لا توجد جوائز بانتظار التسليم', 'error'); return; }
    askBox('جوايز العميل', `<div class="space-y-1.5">${list.map(x => `<div class="flex justify-between items-center bg-darkbg rounded-xl px-3 py-2"><span class="text-white font-bold">${esc(x.prize)} <span class="text-gray-500 text-[11px]">${x.at.slice(0, 10)}</span></span><button onclick="whGive('${x.id}','${phone}')" class="px-2.5 py-1 rounded-lg bg-emerald-950/60 text-emerald-300 font-black text-xs">اتسلّمت ✓</button></div>`).join('')}</div>`, () => { }, 'تمام');
}
function whGive(id, phone) { const x = whData().wins.find(w => w.id === id); if (!x) return; x.given = true; x.givenAt = new Date().toISOString(); logAudit(`تسليم جايزة عجلة الحظ: ${x.name} - ${x.prize}`); saveState(); byId('ask-box')?.remove(); renderClientsTable(); if (whData().wins.some(w => w.phone === phone && !w.given)) whGifts(phone); }
function whCfgDlg() {
    const P = whPrizes(), tot = P.reduce((s, p) => s + p.w, 0) || 1;
    askBox('ضبط جوايز العجلة', `<p class="text-gray-400 text-xs leading-relaxed">الرقم = وزن الاحتمال. كل ما يزيد، الجايزة تطلع أكتر. الصفر بيلغيها. الأحسن تخلي الحلاقة المجانية والشعر والدقن قليلين.</p><div class="space-y-1.5">${P.map(p => `<div class="flex items-center justify-between gap-2 bg-darkbg rounded-xl px-3 py-1.5"><span class="text-white text-xs">${p.e} ${p.n} <span class="text-gray-500">(${(p.w / tot * 100).toFixed(0)}%)</span></span><input id="wc-${p.id}" type="number" min="0" value="${p.w}" class="w-16 bg-panelbg border border-bordergold rounded-lg px-2 py-1 text-white text-center"></div>`).join('')}</div>`, () => {
        const o = {}; WH_DEF.forEach(p => { o[p.id] = Math.max(0, Number(byId('wc-' + p.id).value) || 0); }); if (!Object.values(o).some(v => v > 0)) { showToast('لازم جايزة واحدة على الأقل', 'error'); return false; }
        appState.wheelCfg = o; logAudit('تعديل احتمالات عجلة الحظ'); saveState(); showToast('تم');
    }, 'حفظ');
}
function whHist() {
    const w = whData().wins.slice(0, 40); askBox('سجل العجلة', `<div class="space-y-1.5 max-h-72 overflow-auto text-xs">${w.map(x => `<div class="bg-darkbg rounded-xl px-3 py-2"><b class="text-white">${esc(x.name || x.phone)}</b> كسب <b class="text-gold">${esc(x.prize)}</b><div class="text-gray-500 text-[11px]">${x.at.slice(0, 10)} • ${esc(x.by)} • ${x.given ? 'تم التسليم' : 'بانتظار التسليم'}</div></div>`).join('') || '<p class="text-gray-500">لا توجد لفات مسجَّلة بعد.</p>'}</div>`, () => { }, 'تمام');
}
// تركيب على شاشة العملاء + بعد حفظ الفاتورة
(function () {
    const pills = window.gwClientPills; if (typeof pills === 'function') window.gwClientPills = gwClientPills = function () { pills.apply(this, arguments); const w = byId('gw-cli-pills'); if (w && !byId('wh-hdr')) { const s = document.createElement('span'); s.id = 'wh-hdr'; s.className = 'flex gap-2 mr-auto'; s.innerHTML = `<button onclick="whHist()" class="set-pill">🎡 سجل العجلة</button>${currentUser?.permissions?.settings ? '<button onclick="whCfgDlg()" class="set-pill">ضبط الجوايز</button>' : ''}`; w.appendChild(s); } };
    const sv = window.saveInvoice; if (typeof sv === 'function') window.saveInvoice = saveInvoice = function () {
        const before = new Set(appState.invoices.map(i => i.id)), r = sv.apply(this, arguments);
        try { const inv = appState.invoices.find(i => !before.has(i.id)); if (inv && inv.clientPhone && whSpins(inv.clientPhone).n > 0) setTimeout(() => whOpen(inv.clientPhone), 900); } catch (e) { } return r;
    };
})();
// خيار بديل داخل شاشة العجلة: بدل اللف، العميل ياخد خصم بقيمة نقاطه
(function () {
    const wo = window.whOpen; if (typeof wo !== 'function') return;
    window.whOpen = whOpen = function (phone) {
        const r = wo.apply(this, arguments); try { const box = document.getElementById('wh-box'), s = whSpins(phone), L = gwLoy(); if (box && s.pts >= L.pts) { const go = document.getElementById('wh-go'); go.insertAdjacentHTML('afterend', `<button id="wh-cash" style="width:100%;margin-top:10px;background:#0d0b07;color:#d4af37;font-weight:900;border:1px solid #d4af37;border-radius:14px;padding:12px;font-size:15px">أو خد خصم ${L.egp} ج بدل اللف (من ${L.pts} نقطة)</button>`); document.getElementById('wh-cash').onclick = () => { box.remove(); gwRedeem(phone); }; } } catch (e) { console.error(e); } return r;
    };
})();
