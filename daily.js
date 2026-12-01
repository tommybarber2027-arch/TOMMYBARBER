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
    const tile = (t, val, c) => `<div class="bg-darkbg border border-bordergold rounded-xl p-3"><div class="text-gray-400 text-[11px]">${t}</div><div class="${c || 'text-white'} font-black text-base">${val}</div></div>`;
    const sec = t => `<div class="col-span-2 text-gold font-black text-xs pt-1">${t}</div>`, J = a => a.length ? ' (' + a.map(esc).join('، ') + ')' : '';
    const cash = (k, l) => { const x = bal(k); return x === null ? '' : tile(l, fmt(x) + ' ج.م', 'text-gold'); };
    box.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3"><div class="flex justify-between items-center"><h2 class="text-base font-black fx-shim">ملخص اليوم</h2><span class="text-gray-400 text-xs">${today}</span></div>
      <div class="grid grid-cols-2 gap-2">${sec('المبيعات')}${tile('إجمالي المبيعات', fmt(sales) + ' ج.م', 'text-gold')}${tile('عدد الفواتير', fmt(invs.length))}${tile('الخصومات على الفواتير', fmt(disc))}${tile('مبيعات المنتجات (' + pQty + ')', fmt(pSales))}${tile('ربح المنتجات', fmt(pProfit), 'text-emerald-300')}${tile('أكتر خدمة', topSvc ? esc(topSvc[0]) + ' (' + topSvc[1].q + ')' : '—')}${tile('أعلى حلاق مبيعاً', topBar ? esc(topBar[0]) + ' - ' + fmt(topBar[1]) : '—')}
      ${sec('اللي اتحصّل فعلاً (' + fmt(collected) + ' ج.م)')}${PM_KEYS.map(k => tile(PAYLBL[k], fmt(pay[k]))).join('')}${prepaidIn > 0 ? tile('عربون اتحصّل قبل كده', fmt(prepaidIn)) : ''}
      ${sec('الفلوس دلوقتي')}${cash('drawer', 'الدرج')}${cash('vault', 'الخزنة')}${cash('home', 'خزنة البيت')}
      ${sec('الفريق النهارده')}${tile('حاضر', present + ' من ' + staff.length, 'text-emerald-300')}${tile('غايب', absent + J(names.absent), absent ? 'text-red-300' : 'text-white')}${tile('متأخر', late + J(names.late), late ? 'text-amber-300' : 'text-white')}${tile('انصرف بدري', early + J(names.early), early ? 'text-amber-300' : 'text-white')}${notYet > 0 ? tile('لسه ما اتسجلش', notYet) : ''}
      ${sec('مصروفات وسلف النهارده')}${tile('المصروفات', fmt(exp), 'text-red-300')}${tile('سلف للموظفين (' + advs.length + ')', fmt(adv), 'text-red-300')}${bonus ? tile('مكافآت وإضافات', fmt(bonus), 'text-emerald-300') : ''}${pen ? tile('جزاءات', fmt(pen), 'text-red-300') : ''}${tile('صافي اليوم (مبيعات - مصروفات - سلف)', fmt(sales - exp - adv), sales - exp - adv < 0 ? 'text-red-300' : 'text-emerald-300')}</div>
      <p class="text-gray-500 text-[11px] leading-relaxed">المبيعات = قيمة الفواتير. المحصّل = اللي دخل فعلاً: العربون يوم ما اتدفع، والمتبقي يوم الزيارة. فمفيش حاجة بتتحسب مرتين.</p></div>`;
}
