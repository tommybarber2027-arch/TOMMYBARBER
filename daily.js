(function(){const st=document.createElement('style');st.textContent='#rep-day .ds-h{color:#E4C06A;font-weight:900;font-size:12px;margin:10px 0 6px}#rep-day .ds-g{display:grid;grid-template-columns:1fr 1fr;gap:8px}#rep-day .ds-t{background:#0e0e14;border:1px solid rgba(228,192,106,.25);border-radius:12px;padding:10px 12px;height:76px;overflow:hidden;display:flex;flex-direction:column;justify-content:center;gap:2px}#rep-day .ds-l{font-size:11px;color:#9ca3af}#rep-day .ds-v{font-size:15px;font-weight:900;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#rep-day .ds-s{font-size:11px;color:#9ca3af;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}';document.head.appendChild(st)})();
// ===================== ملخص اليوم (تفصيل كامل) + أسامي الدفع الجديدة =====================
function dsDay() { return localISO(new Date(Date.now() - BIZ_SHIFT)); }
function renderDaySummary() {
    const v = document.getElementById('rep-tab-day'); if (!v) return;
    let box = document.getElementById('rep-day'); if (!box) { box = document.createElement('div'); box.id = 'rep-day'; v.appendChild(box); }
    const today = dsDay(), invs = appState.invoices.filter(i => !i.deleted && i.date === today);
    const sales = invs.reduce((s, i) => s + Number(i.total || 0), 0), disc = invs.reduce((s, i) => s + Number(i.discount || 0), 0);
    const pay = {}; PM_KEYS.forEach(k => pay[k] = 0); invs.forEach(i => { const m = pmNorm(i.paymentMethod); pay[m] = (pay[m] || 0) + Number(i.total || 0) - Number(i.prepaid || 0); });
    const dep = collectedDeposits(d => d === today); PM_KEYS.forEach(m => { pay[m] = (pay[m] || 0) + (dep[m] || 0); });
    const prepaidIn = invs.reduce((t, i) => t + Number(i.prepaid || 0), 0), collected = PM_KEYS.reduce((t, m) => t + (pay[m] || 0), 0);
    let pSales = 0, pQty = 0, pProfit = 0; const svc = {}, by = {}, prod = {}, csh = {}, byN = {};
    invs.forEach(inv => { const f = invFactor(inv); (inv.items || []).forEach(it => {
        const t = it.price * it.qty * f;
        if (it.kind === 'product') { pSales += t; pQty += it.qty; pProfit += t - Number(it.cost || 0) * it.qty; const q = prod[it.name] = prod[it.name] || { q: 0, t: 0 }; q.q += it.qty; q.t += t; }
        else { const r = svc[it.name] = svc[it.name] || { q: 0, t: 0 }; r.q += it.qty; r.t += t; }
        const bn = inv.barberName || '—'; by[bn] = (by[bn] || 0) + t; });
        const bn2 = inv.barberName || '—'; byN[bn2] = (byN[bn2] || 0) + 1; const cn = inv.cashierName || '—'; csh[cn] = (csh[cn] || 0) + 1; });
    const topSvc = Object.entries(svc).sort((a, b) => b[1].q - a[1].q)[0], topBar = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    const exp = (appState.finExpenses || []).filter(e => e.date === today && !e.draw).reduce((s, e) => s + Number(e.amount || 0), 0);
    const advs = (appState.finAdv || []).concat(appState.advances || []).filter(a => a.date === today), adv = advs.reduce((s, a) => s + Number(a.amount || 0), 0);
    const cws = (appState.commWithdrawals || []).filter(a => a.date === today), cw = cws.reduce((s, a) => s + Number(a.amount || 0), 0);
    const adj = (appState.payAdj || []).filter(a => a.date === today), bonus = adj.filter(a => a.kind === 'bonus').reduce((s, a) => s + Number(a.amount), 0), pen = adj.filter(a => a.kind === 'penalty').reduce((s, a) => s + Number(a.amount), 0);
    const log = (appState.attendanceLog || {})[today] || {}, staff = (appState.barbers || []).filter(b => !b.hidden && b.att !== false);
    let present = 0, absent = 0, late = 0, early = 0; const names = { absent: [], late: [], early: [] };
    staff.forEach(b => { const r = log[b.id]; if (!r) return; if (r.st === 'absent') { absent++; names.absent.push(b.name); return; } if (r.st !== 'present') return; present++;
        if (r.in && chargeMin(calcLateMinutes(b.shiftStart || '12:00', r.in), b) > 0) { late++; names.late.push(b.name); }
        if (r.out && b.shiftEnd) { const S = toMin(b.shiftStart || '12:00'); let E = toMin(b.shiftEnd), O = toMin(r.out); if (E <= S) E += 1440; if (O < S - 120) O += 1440; if (O < E) { early++; names.early.push(b.name); } } });
    const notYet = staff.length - present - absent;
    const bal = k => { try { return accBal(k); } catch (e) { return null; } };
    const topProd = Object.entries(prod).sort((a, b) => b[1].q - a[1].q)[0], topCsh = Object.entries(csh).sort((a, b) => b[1] - a[1])[0];
    const tile = (t, val, c, sub) => `<div class="ds-t"><div class="ds-l">${t}</div><div class="ds-v ${c || 'text-white'}">${val}</div><div class="ds-s">${sub || '&nbsp;'}</div></div>`;
    const G = (title, arr) => `<div class="ds-h">${title}</div><div class="ds-g">${arr.join('')}</div>`;
    const cash = (k, l) => { const x = bal(k); return tile(l, x === null ? '—' : fmt(x) + ' ج.م', 'text-gold'); };
    const net = sales - exp - adv - cw, money = ['drawer', 'vault', 'home'].reduce((t, k) => t + (bal(k) || 0), 0), nm = x => x ? esc(x) : '—';
    const perms0 = (currentUser && currentUser.permissions) || {};
    const canSeeStaff = !!perms0.barbers, canSeeCash = !!(perms0.finance || perms0.drawer), canSeeFinance = !!perms0.finance;
    box.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl p-4"><div class="flex justify-between items-center"><h2 class="text-base font-black fx-shim">ملخص اليوم</h2><span class="text-gray-400 text-xs">${today}</span></div>
      ${G('شغل النهارده', [
        tile('إجمالي المبيعات', fmt(sales) + ' ج.م', 'text-gold'),
        tile('عدد الفواتير', fmt(invs.length), '', disc > 0 ? 'خصومات ' + fmt(disc) + ' ج.م' : ''),
        tile('أكتر مصفف شعر شغلاً', topBar ? nm(topBar[0]) : '—', '', topBar ? fmt(topBar[1]) + ' ج.م • ' + byN[topBar[0]] + ' فاتورة' : ''),
        tile('أكتر خدمة اتعملت', topSvc ? nm(topSvc[0]) : '—', '', topSvc ? topSvc[1].q + ' مرة' : ''),
        tile('أكتر منتج اتباع', topProd ? nm(topProd[0]) : '—', '', topProd ? 'اتباع ' + topProd[1].q + ' • ' + fmt(topProd[1].t) + ' ج.م' : 'لا توجد مبيعات منتجات'),
        tile('الكاشير الأعلى', topCsh ? nm(topCsh[0]) : '—', '', topCsh ? topCsh[1] + ' فاتورة' : '')])}
      ${(canSeeStaff && typeof featOff === 'function' && featOff('attendance')) ? '' : (canSeeStaff ? G('الحضور', [tile('حاضر', present + ' من ' + staff.length, 'text-emerald-300'), tile('غايب', absent, absent ? 'text-red-300' : 'text-white', names.absent.map(esc).join('، ')), tile('متأخر', late, late ? 'text-amber-300' : 'text-white', names.late.map(esc).join('، ')), tile('انصرف بدري', early, early ? 'text-amber-300' : 'text-white', names.early.map(esc).join('، '))]) : '')}
      ${G('المحصّل فعلاً: ' + fmt(collected) + ' ج.م', PM_KEYS.map(k => tile(PAYLBL[k], fmt(pay[k] || 0) + ' ج.م')))}
      ${canSeeCash ? G('الفلوس دلوقتي', [cash('drawer', 'الدرج'), cash('vault', 'الخزنة'), cash('home', 'خزنة البيت'), tile('الإجمالي', fmt(money) + ' ج.م', 'text-gold')]) : ''}
      ${canSeeFinance ? G('المصروفات والسلف', [tile('المصروفات', fmt(exp) + ' ج.م', 'text-red-300'), tile('سلف للموظفين', fmt(adv) + ' ج.م', 'text-red-300', advs.length + ' سلفة')].concat(cw > 0 ? [tile('سحب عمولة نقدًا', fmt(cw) + ' ج.م', 'text-sky-300', cws.length + ' عملية (منفصلة عن السلف)')] : []).concat([tile('مكافآت وجزاءات', fmt(bonus) + ' / ' + fmt(pen), '', 'مكافآت / جزاءات'), tile('صافي اليوم', fmt(net) + ' ج.م', net < 0 ? 'text-red-300' : 'text-emerald-300', 'مبيعات − مصروفات − سلف' + (cw > 0 ? ' − سحب عمولة' : ''))])) : ''}
      <p class="text-gray-500 text-[11px] leading-relaxed mt-3">المبيعات = قيمة الفواتير. المحصّل = اللي دخل فعلاً (العربون يوم ما اتدفع والمتبقي يوم الزيارة)، فلا يُحتسب أي مبلغ مرتين.</p></div>`;
}
