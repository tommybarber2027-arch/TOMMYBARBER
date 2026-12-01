(function(){const st=document.createElement('style');st.textContent='#rep-day .ds-h{color:#E4C06A;font-weight:900;font-size:12px;margin:10px 0 6px}#rep-day .ds-g{display:grid;grid-template-columns:1fr 1fr;gap:8px}#rep-day .ds-t{background:#0e0e14;border:1px solid rgba(228,192,106,.25);border-radius:12px;padding:10px 12px;min-height:64px;display:flex;flex-direction:column;justify-content:center;gap:2px}#rep-day .ds-t:last-child:nth-child(odd){grid-column:1/-1}#rep-day .ds-l{font-size:11px;color:#9ca3af}#rep-day .ds-v{font-size:15px;font-weight:900;line-height:1.3}#rep-day .ds-s{font-size:11px;color:#9ca3af}';document.head.appendChild(st)})();
// ===================== ملخص اليوم (تفصيل كامل) + أسامي الدفع الجديدة =====================
function dsDay() { return localISO(new Date(Date.now() - BIZ_SHIFT)); }
function renderDaySummary() {
    const v = document.getElementById('view-reports'); if (!v) return;
    let box = document.getElementById('rep-day'); if (!box) { box = document.createElement('div'); box.id = 'rep-day'; v.insertBefore(box, v.firstChild); }
    if (v.firstChild !== box) v.insertBefore(box, v.firstChild);
    const today = dsDay(), invs = appState.invoices.filter(i => !i.deleted && i.date === today);
    const sales = invs.reduce((s, i) => s + Number(i.total || 0), 0), disc = invs.reduce((s, i) => s + Number(i.discount || 0), 0);
    const pay = { cash: 0, instapay: 0, vodafone: 0, card: 0 }; invs.forEach(i => { pay[pmNorm(i.paymentMethod)] += Number(i.total || 0) - Number(i.prepaid || 0); });
    const dep = collectedDeposits(d => d === today); PM_KEYS.forEach(m => { pay[m] += dep[m] || 0; });
    const prepaidIn = invs.reduce((t, i) => t + Number(i.prepaid || 0), 0), collected = PM_KEYS.reduce((t, m) => t + pay[m], 0);
    let pSales = 0, pQty = 0, pProfit = 0; const svc = {}, by = {};
    invs.forEach(inv => { const f = invFactor(inv); (inv.items || []).forEach(it => {
        const t = it.price * it.qty * f;
        if (it.kind === 'product') { pSales += t; pQty += it.qty; pProfit += t - Number(it.cost || 0) * it.qty; }
        else { const r = svc[it.name] = svc[it.name] || { q: 0, t: 0 }; r.q += it.qty; r.t += t; }
        const bn = inv.barberName || '—'; by[bn] = (by[bn] || 0) + t; }); });
    const topSvc = Object.entries(svc).sort((a, b) => b[1].q - a[1].q)[0], topBar = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    const exp = (appState.finExpenses || []).filter(e => e.date === today && !e.draw).reduce((s, e) => s + Number(e.amount || 0), 0);
    const advs = (appState.finAdv || []).concat(appState.advances || []).filter(a => a.date === today), adv = advs.reduce((s, a) => s + Number(a.amount || 0), 0);
    const adj = (appState.payAdj || []).filter(a => a.date === today), bonus = adj.filter(a => a.kind === 'bonus').reduce((s, a) => s + Number(a.amount), 0), pen = adj.filter(a => a.kind === 'penalty').reduce((s, a) => s + Number(a.amount), 0);
    const log = (appState.attendanceLog || {})[today] || {}, staff = (appState.barbers || []).filter(b => !b.hidden);
    let present = 0, absent = 0, late = 0, early = 0; const names = { absent: [], late: [], early: [] };
    staff.forEach(b => { const r = log[b.id]; if (!r) return; if (r.st === 'absent') { absent++; names.absent.push(b.name); return; } if (r.st !== 'present') return; present++;
        if (r.in && chargeMin(calcLateMinutes(b.shiftStart || '12:00', r.in), b) > 0) { late++; names.late.push(b.name); }
        if (r.out && b.shiftEnd) { const S = toMin(b.shiftStart || '12:00'); let E = toMin(b.shiftEnd), O = toMin(r.out); if (E <= S) E += 1440; if (O < S - 120) O += 1440; if (O < E) { early++; names.early.push(b.name); } } });
    const notYet = staff.length - present - absent;
    const bal = k => { try { return accBal(k); } catch (e) { return null; } };
    const tile = (t, val, c, sub) => `<div class="ds-t"><div class="ds-l">${t}</div><div class="ds-v ${c || 'text-white'}">${val}</div>${sub ? `<div class="ds-s">${sub}</div>` : ''}</div>`;
    const G = (title, arr) => { arr = arr.filter(Boolean); return arr.length ? `<div class="ds-h">${title}</div><div class="ds-g">${arr.join('')}</div>` : ''; };
    const J = a => a.map(esc).join('، '), cash = (k, l) => { const x = bal(k); return x === null ? '' : tile(l, fmt(x) + ' ج.م', 'text-gold'); };
    const net = sales - exp - adv;
    box.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3"><div class="flex justify-between items-center"><h2 class="text-base font-black fx-shim">ملخص اليوم</h2><span class="text-gray-400 text-xs">${today}</span></div>
      ${G('المبيعات', [tile('إجمالي المبيعات', fmt(sales) + ' ج.م', 'text-gold'), tile('عدد الفواتير', fmt(invs.length)), tile('الخصومات على الفواتير', fmt(disc) + ' ج.م'), tile('مبيعات المنتجات', fmt(pSales) + ' ج.م', '', pQty + ' قطعة'), tile('ربح المنتجات', fmt(pProfit) + ' ج.م', 'text-emerald-300'), tile('أكتر خدمة', topSvc ? esc(topSvc[0]) : '—', '', topSvc ? topSvc[1].q + ' مرة' : ''), tile('أعلى حلاق مبيعاً', topBar ? esc(topBar[0]) : '—', '', topBar ? fmt(topBar[1]) + ' ج.م' : '')])}
      ${G('المحصّل فعلاً: ' + fmt(collected) + ' ج.م', PM_KEYS.map(k => tile(PAYLBL[k], fmt(pay[k]) + ' ج.م')).concat(prepaidIn > 0 ? [tile('عربون اتحصّل قبل كده', fmt(prepaidIn) + ' ج.م')] : []))}
      ${G('الفلوس دلوقتي', [cash('drawer', 'الدرج'), cash('vault', 'الخزنة'), cash('home', 'خزنة البيت')])}
      ${G('الفريق النهارده', [tile('حاضر', present + ' من ' + staff.length, 'text-emerald-300'), tile('غايب', absent, absent ? 'text-red-300' : 'text-white', J(names.absent)), tile('متأخر', late, late ? 'text-amber-300' : 'text-white', J(names.late)), tile('انصرف بدري', early, early ? 'text-amber-300' : 'text-white', J(names.early)), notYet > 0 ? tile('لسه ما اتسجلش', notYet) : ''])}
      ${G('المصروفات والسلف', [tile('المصروفات', fmt(exp) + ' ج.م', 'text-red-300'), tile('سلف للموظفين', fmt(adv) + ' ج.م', 'text-red-300', advs.length + ' سلفة'), bonus ? tile('مكافآت وإضافات', fmt(bonus) + ' ج.م', 'text-emerald-300') : '', pen ? tile('جزاءات', fmt(pen) + ' ج.م', 'text-red-300') : '', tile('صافي اليوم', fmt(net) + ' ج.م', net < 0 ? 'text-red-300' : 'text-emerald-300', 'مبيعات − مصروفات − سلف')])}
      <p class="text-gray-500 text-[11px] leading-relaxed">المبيعات = قيمة الفواتير. المحصّل = اللي دخل فعلاً: العربون يوم ما اتدفع، والمتبقي يوم الزيارة. فمفيش حاجة بتتحسب مرتين.</p></div>`;
}
