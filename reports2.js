// ===== تقارير تفصيلية: الموظفين / المنتجات / الخدمات =====
// ملف منفصل تمامًا عن reports.js/daily.js/products.js. كل ما هنا للقراءة فقط (لا يوجد saveState ولا تعديل بيانات).
let repTab = 'day';
let repSearchQ = { staff: '', products: '', services: '', payroll: '', attendance: '' };
// توحيد الحروف المتشابهة عشان البحث يلاقي "احمد" لما حد يكتب "أحمد" وبالعكس
function repNorm(s) { return String(s || '').replace(/[ً-ْ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase(); }
const REP_TABS = ['day', 'overview', 'staff', 'products', 'services', 'partners', 'attendance', 'payroll', 'followed'];
function repPerm(tab) {
    if (tab === 'staff') return !!(currentUser && currentUser.permissions && currentUser.permissions.barbers);
    if (tab === 'products') return !(typeof featOff === 'function' && featOff('products'));
    if (tab === 'partners') return !(typeof featOff === 'function' && featOff('partners')) && typeof ptSuper === 'function' && (ptSuper() || !!ptMine());
    if (tab === 'attendance') return !(typeof featOff === 'function' && featOff('attendance')) && !!(currentUser && currentUser.permissions && currentUser.permissions.barbers);
    if (tab === 'payroll') return !!(currentUser && currentUser.permissions && currentUser.permissions.barbers);
    if (tab === 'followed') return !!(currentUser && currentUser.permissions && currentUser.permissions.settings);
    return true;
}
function repSyncVisibility() {
    REP_TABS.forEach(t => {
        const b = document.getElementById('rep-mtab-' + t); if (!b) return;
        b.classList.toggle('hidden', !repPerm(t));
    });
    if (!repPerm(repTab)) repTab = 'day';
}
function repSetTab(tab) {
    if (!repPerm(tab)) return;
    repTab = tab;
    REP_TABS.forEach(t => {
        const pane = document.getElementById('rep-tab-' + t), btn = document.getElementById('rep-mtab-' + t);
        if (pane) pane.classList.toggle('hidden', t !== tab);
        if (btn) btn.className = 'rep-main-tab-btn px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ' + (t === tab ? 'font-black bg-gold text-black' : 'bg-darkbg border border-bordergold text-gray-300');
    });
    repRenderActiveTab();
}
function repRenderActiveTab() {
    try {
        if (repTab === 'staff') renderStaffReportList();
        else if (repTab === 'products') renderProductReportList();
        else if (repTab === 'services') renderServiceReportList();
        else if (repTab === 'partners') renderPartnersReport();
        else if (repTab === 'attendance') renderAttendanceReport();
        else if (repTab === 'payroll') renderPayrollReport();
        else if (repTab === 'followed' && typeof renderFollowedReport === 'function') renderFollowedReport();
    } catch (e) { console.error(e); }
}

// ---------- أدوات مشتركة للشهور (بتاخد في الاعتبار الشهور المؤرشفة كمان) ----------
function monthAdd(m, delta) {
    const parts = /^(\d{4})-(\d{2})$/.exec(m || ''); if (!parts) return m;
    const d = new Date(Number(parts[1]), Number(parts[2]) - 1 + delta, 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
function invoicesForMonth(m) {
    const live = (appState.invoices || []).filter(i => !i.deleted && (i.date || '').startsWith(m));
    const ar = (appState.archive || []).find(r => r.month === m);
    if (ar && ar.data && ar.data.invoices) return live.concat(ar.data.invoices.filter(i => !i.deleted));
    return live;
}

// ---------- الموظفين ----------
function staffJoinInfo(b) {
    const m = /^b-(\d+)$/.exec(b.id || '');
    if (m) { const t = Number(m[1]); if (t > 1577836800000 && t < Date.now() + 86400000) return new Date(t).toLocaleDateString('ar-EG'); }
    return 'غير متاح (موظف مُضاف قبل تفعيل هذه الميزة)';
}
// ترتيب الصنايعية حسب المبيعات/العمولة في شهر معيّن، للمقارنة والتكريم
function staffMonthRanking(m) {
    const invs = invoicesForMonth(m), list = (appState.barbers || []).filter(b => !b.hidden && isPerf(b));
    const orig = payrollMonth; let rows = [];
    try {
        payrollMonth = m;
        rows = list.map(b => { const c = calculateStaffPayroll(b, invs); return { id: b.id, name: b.name, sales: c.totalSales, comm: c.totalComm, invCount: c.invCount }; });
    } finally { payrollMonth = orig; }
    return rows.sort((a, b) => b.sales - a.sales);
}
function renderStaffReportList() {
    const v = document.getElementById('rep-tab-staff'); if (!v) return;
    if (!repPerm('staff')) { v.innerHTML = '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 text-center text-gray-400 text-xs">مش مصرح لك بتفاصيل الموظفين.</div>'; return; }
    const list = (appState.barbers || []).slice().sort((a, b) => (a.hidden ? 1 : 0) - (b.hidden ? 1 : 0) || a.name.localeCompare(b.name, 'ar'));
    const curM = payrollMonth, prevM = monthAdd(curM, -1);
    const curRank = staffMonthRanking(curM), prevRank = staffMonthRanking(prevM);
    const prevMap = {}; prevRank.forEach((r, i) => prevMap[r.id] = { sales: r.sales, rank: i + 1 });
    const medal = ['🥇', '🥈', '🥉'];
    const board = curRank.filter(r => r.sales > 0 || r.invCount > 0).slice(0, 5);
    const boardHtml = board.length ? `<div class="bg-panelbg border border-gold/50 rounded-2xl p-4 space-y-2 mb-3">
        <h3 class="text-sm font-black text-gold">🏆 ترتيب الصنايعية — ${esc(curM)}</h3>
        ${board.map((r, i) => {
        const prev = prevMap[r.id], diff = prev ? r.sales - prev.sales : null;
        const diffHtml = diff == null ? '<span class="text-[10px] text-gray-500">لا توجد بيانات عن الشهر الماضي</span>' : diff > 0 ? `<span class="text-[11px] text-emerald-300">▲ ${fmt(diff)} ج.م عن الشهر الماضي</span>` : diff < 0 ? `<span class="text-[11px] text-red-300">▼ ${fmt(Math.abs(diff))} ج.م عن الشهر الماضي</span>` : `<span class="text-[11px] text-gray-400">مطابق تمامًا للشهر الماضي</span>`;
        return `<button onclick="renderStaffReportDetail('${r.id}')" class="w-full text-right bg-darkbg border border-bordergold rounded-xl p-3 flex items-center justify-between gap-2 hover:border-gold transition">
            <div class="flex items-center gap-2"><span class="text-lg">${medal[i] || ('#' + (i + 1))}</span><div><b class="text-white text-sm block">${esc(r.name)}</b>${diffHtml}</div></div>
            <div class="text-left"><b class="text-gold text-sm block">${fmt(r.sales)} ج.م</b><span class="text-[10px] text-gray-400">عمولة ${fmt(r.comm)} ج.م</span></div>
        </button>`;
    }).join('')}
        <p class="text-gray-500 text-[11px] leading-relaxed">الترتيب ده بالمبيعات، وبيتقارن بشهر الحساب السابق عشان تقدر تكافئ اللي حقق أكتر.</p>
      </div>` : '';
    v.innerHTML = boardHtml
        + `<div class="mb-3"><input type="text" id="rep-staff-search" value="${esc(repSearchQ.staff)}" oninput="repSearchQ.staff=this.value; repRenderStaffGrid();" placeholder="🔍 ابحث باسم الموظف..." class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-gold" /></div>`
        + '<div id="rep-staff-grid"></div>';
    repRenderStaffGrid();
}
function repRenderStaffGrid() {
    const grid = document.getElementById('rep-staff-grid'); if (!grid) return;
    const q = repNorm((repSearchQ.staff || '').trim());
    const list = (appState.barbers || []).slice()
        .filter(b => !q || repNorm(b.name).includes(q))
        .sort((a, b) => (a.hidden ? 1 : 0) - (b.hidden ? 1 : 0) || a.name.localeCompare(b.name, 'ar'));
    grid.innerHTML = '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">' + (list.map(b =>
        `<button onclick="renderStaffReportDetail('${b.id}')" class="text-right bg-panelbg border border-bordergold rounded-2xl p-4 hover:border-gold transition ${b.hidden ? 'opacity-50' : ''}">
            <div class="flex items-center justify-between"><b class="text-white text-sm">${esc(b.name)}</b><span class="text-[10px] px-2 py-0.5 rounded-full bg-golddark border border-gold/30 text-gold">${esc(roleLabel(b.role || 'barber'))}</span></div>
            <div class="text-[11px] text-gray-400 mt-1">${b.hidden ? 'مخفي' : 'شغال'}</div>
        </button>`).join('') || (q ? '<div class="text-gray-400 text-xs">لا توجد نتائج لـ "' + esc(repSearchQ.staff) + '".</div>' : '<div class="text-gray-400 text-xs">لا يوجد موظفون مسجّلون بعد.</div>')) + '</div>';
}
// إجمالي الموظف منذ تسجيله حتى شهر الحساب الحالي: يعيد نفس حساب الرواتب الشهري (calculateStaffPayroll) لكل شهر فيه نشاط فعلي ثم يجمعهم، حتى لا يتكرر المنطق
function staffLifetimeStats(b) {
    const months = new Set();
    (appState.invoices || []).forEach(inv => {
        if (inv.deleted || !inv.date) return;
        const mine = inv.barberId === b.id || (inv.items || []).some(it => it.doerId === b.id || it.sellerId === b.id);
        if (mine) months.add(String(inv.date).slice(0, 7));
    });
    const log = appState.attendanceLog || {}, recs = appState.attendanceRecords || {};
    Object.keys(log).forEach(d => { if (log[d] && log[d][b.id]) months.add(d.slice(0, 7)); });
    Object.keys(recs).forEach(d => { if (recs[d] && recs[d][b.id]) months.add(d.slice(0, 7)); });
    (appState.advances || []).concat(appState.finAdv || [], appState.payAdj || [], appState.advRepay || []).forEach(a => { if (a.staffId === b.id && a.date) months.add(String(a.date).slice(0, 7)); });
    months.add(getTodayISO().slice(0, 7));
    const sorted = [...months].filter(m => /^\d{4}-\d{2}$/.test(m)).sort().slice(-500);
    const orig = payrollMonth;
    const agg = { presentDays: 0, absentDays: 0, workMinutes: 0, totalSales: 0, totalComm: 0, netBaseSalary: 0, advancesTotal: 0, advancesOnly: 0, lateDedPosted: 0, bonusTotal: 0, penaltyTotal: 0, netPayable: 0, invCount: 0, monthsActive: 0 };
    try {
        sorted.forEach(m => {
            payrollMonth = m;
            const invs = (appState.invoices || []).filter(i => !i.deleted && (i.date || '').startsWith(m));
            const c = calculateStaffPayroll(b, invs);
            if (c.presentDays || c.absentDays || c.invCount || c.advancesTotal || c.netPayable) agg.monthsActive++;
            agg.presentDays += c.presentDays; agg.absentDays += c.absentDays; agg.workMinutes += c.workMinutes;
            agg.totalSales += c.totalSales; agg.totalComm += c.totalComm; agg.netBaseSalary += c.netBaseSalary;
            agg.advancesTotal += c.advancesTotal; agg.advancesOnly += c.advancesOnly; agg.lateDedPosted += c.lateDedPosted; agg.bonusTotal += c.bonusTotal; agg.penaltyTotal += c.penaltyTotal;
            agg.netPayable += c.netPayable; agg.invCount += c.invCount;
        });
    } finally { payrollMonth = orig; }
    const join = /^b-(\d+)$/.exec(b.id || ''); let joinTs = null;
    if (join) { const t = Number(join[1]); if (t > 1577836800000 && t < Date.now() + 86400000) joinTs = t; }
    let tenure = '';
    if (joinTs) { const days = Math.floor((Date.now() - joinTs) / 864e5); tenure = days < 30 ? days + ' يوم' : days < 365 ? Math.floor(days / 30) + ' شهر' : (Math.floor(days / 365) + ' سنة و' + Math.floor((days % 365) / 30) + ' شهر'); }
    return Object.assign(agg, { tenure, firstMonth: sorted[0] || null });
}
// سجل الشهر يوم بيوم لموظف معيّن — بيدمج مصدري الحضور (attendanceLog الحالي + attendanceRecords القديم) بنفس أولوية باقي الحسابات
function staffMonthDays(b, m) {
    if ((b && b.att === false) || (typeof featOff === 'function' && featOff('attendance'))) return [];
    const log = appState.attendanceLog || {}, recs = appState.attendanceRecords || {};
    const days = {};
    Object.keys(log).forEach(d => { if (d.startsWith(m) && log[d] && log[d][b.id] && log[d][b.id].st) days[d] = { src: 'log', r: log[d][b.id] }; });
    Object.keys(recs).forEach(d => { if (d.startsWith(m) && !days[d] && recs[d] && recs[d][b.id]) days[d] = { src: 'rec', r: recs[d][b.id] }; });
    return Object.keys(days).sort().map(d => {
        const { src, r } = days[d];
        if (src === 'log') {
            const late = r.st === 'present' && r.in ? calcLateMinutes(b.shiftStart || '12:00', r.in) : 0;
            let early = 0;
            if (r.st === 'present' && r.out && b.shiftEnd) { const S = toMin(b.shiftStart || '12:00'); let E = toMin(b.shiftEnd), O = toMin(r.out); if (E <= S) E += 1440; if (O < S - 120) O += 1440; if (O < E) early = E - O; }
            return { date: d, status: r.st, checkIn: r.in ? formatTime12(r.in) : '', checkOut: r.out ? formatTime12(r.out) : '', lateMin: chargeMin(late, b), earlyMin: chargeEarly(early, b), noNotice: !!r.noNotice };
        }
        return { date: d, status: r.status, checkIn: r.checkIn || '', checkOut: r.checkOut || '', lateMin: chargeMin(Number(r.lateMinutes || 0), b), earlyMin: chargeEarly(Number(r.earlyMinutes || 0), b), noNotice: !!r.noNotice };
    });
}
const STAT_LABEL = { present: ['✅', 'حاضر', 'text-emerald-300'], absent: ['❌', 'غائب', 'text-red-300'], leave: ['🏖️', 'إجازة', 'text-sky-300'] };
// تسمية نظام الأجر: مستخدمة في تقرير تفاصيل الموظف وجدول المرتبات معًا، عشان النص يتطابق في كل مكان
const PAY_TYPE_LABEL = { commission: 'نسبة فقط', salary: 'راتب ثابت فقط', both: 'راتب ثابت + نسبة', none: 'بدون راتب أو عمولة', rent: 'إيجار كرسي' };
function staffDayRow(x) {
    const s = STAT_LABEL[x.status] || ['○', x.status, 'text-gray-400'];
    const label = x.status === 'absent' ? (x.noNotice ? 'غائب من غير إذن' : 'غائب بإذن') : s[1];
    const cls = x.status === 'absent' && x.noNotice ? 'text-red-400' : s[2];
    return `<tr class="border-b border-bordergold/30 last:border-0">
        <td class="p-1.5 text-right">${esc(x.date)}</td>
        <td class="p-1.5 text-center ${cls} font-bold">${s[0]} ${label}</td>
        <td class="p-1.5 text-center text-gray-300" dir="ltr">${x.checkIn ? esc(x.checkIn) : '—'}</td>
        <td class="p-1.5 text-center text-gray-300" dir="ltr">${x.checkOut ? esc(x.checkOut) : '—'}</td>
        <td class="p-1.5 text-center ${x.lateMin ? 'text-amber-300' : 'text-gray-600'}">${x.lateMin ? fmtDur(x.lateMin) : '—'}</td>
        <td class="p-1.5 text-center ${x.earlyMin ? 'text-amber-300' : 'text-gray-600'}">${x.earlyMin ? fmtDur(x.earlyMin) : '—'}</td>
    </tr>`;
}
function renderStaffReportDetail(id) {
    const v = document.getElementById('rep-tab-staff'); if (!v || !repPerm('staff')) return;
    const b = (appState.barbers || []).find(x => x.id === id); if (!b) { renderStaffReportList(); return; }
    const m = payrollMonth, invs = (appState.invoices || []).filter(i => !i.deleted && (i.date || '').startsWith(m));
    const c = calculateStaffPayroll(b, invs);
    const lt = staffLifetimeStats(b);
    const advs = (appState.advances || []).concat(appState.finAdv || [], (appState.payAdj || []).filter(a => a.kind === 'penalty'), appState.advRepay || []).filter(a => a.staffId === id && (a.date || '').startsWith(m)).sort((x, y) => (x.date || '').localeCompare(y.date || ''));
    const { lateDedPosted, advancesOnly } = c;
    const tile = (t, val, cl) => `<div class="bg-darkbg border border-bordergold rounded-xl p-3"><div class="text-gray-400 text-[11px]">${t}</div><div class="${cl || 'text-white'} font-black text-base">${val}</div></div>`;
    const money0 = v => v > 0 ? fmt(v) + ' ج.م' : 'لا يوجد';
    const dur0 = v => v > 0 ? fmtDur(v) : 'لا يوجد';
    const days = staffMonthDays(b, m);
    const typeNames = PAY_TYPE_LABEL;
    v.innerHTML = `<div class="flex items-center gap-2"><button onclick="renderStaffReportList()" class="px-3 py-1.5 rounded-xl border border-bordergold bg-darkbg text-gray-300 text-xs font-bold">← رجوع</button>
      <label class="text-xs text-gray-300 flex items-center gap-2 mr-auto">شهر الحساب <input type="month" class="pm-input bg-panelbg border border-bordergold rounded-xl px-3 py-1.5 text-xs text-white" onchange="setPayrollMonth(this.value)" value="${esc(m)}"></label></div>
    <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between flex-wrap gap-2"><h2 class="text-base font-black text-white">${esc(b.name)}</h2><span class="text-[11px] px-2.5 py-1 rounded-full bg-golddark border border-gold/30 text-gold">${esc(roleLabel(b.role || 'barber'))} • ${typeNames[b.payType || 'commission']}</span></div>
      <div class="text-[11px] text-gray-400">تاريخ التسجيل: <b class="text-gray-200">${staffJoinInfo(b)}</b>${lt.tenure ? ' • مدة العمل: <b class="text-gray-200">' + lt.tenure + '</b>' : ''}${b.phone1 ? ' • <span dir="ltr">' + esc(b.phone1) + '</span>' : ''}</div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        ${tile('أيام الحضور', c.presentDays + ' يوم', 'text-emerald-300')}
        ${tile('غاب بإذن', (c.absentWithNotice || 0) + ' يوم', c.absentWithNotice ? 'text-amber-300' : 'text-white')}
        ${tile('غاب من غير إذن', (c.absentNoNotice || 0) + ' يوم', c.absentNoNotice ? 'text-red-300' : 'text-white')}
        ${tile('ساعات الشغل', dur0(c.workMinutes))}
        ${tile('أيام فيها تأخير', c.lateDays + ' يوم' + (c.lateMinutes ? ' • ' + fmtDur(c.lateMinutes) : ''), c.lateDays ? 'text-amber-300' : 'text-white')}
        ${tile('التأخير المحتسَب فعليًا (بعد السماح)', c.chargeMinutes ? fmtDur(c.chargeMinutes) : 'لا يوجد', c.chargeMinutes ? 'text-amber-300' : 'text-white')}
        ${tile('الانصراف المبكر المحتسَب (بعد السماح)', c.earlyMin ? fmtDur(c.earlyMin) : 'لا يوجد', c.earlyMin ? 'text-amber-300' : 'text-white')}
        ${tile('مبيعاته هذا الشهر', money0(c.totalSales), 'text-gold')}
        ${tile('عدد فواتيره', c.invCount)}
      </div>
    </div>
    <div class="bg-panelbg border border-gold/50 rounded-2xl p-4 space-y-3">
      <h3 class="text-sm font-black text-gold">📊 الإجمالي منذ التسجيل${lt.firstMonth ? ' (من ' + esc(lt.firstMonth) + ' حتى الآن)' : ''}</h3>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        ${tile('إجمالي أيام الحضور', lt.presentDays + ' يوم', 'text-emerald-300')}
        ${tile('إجمالي أيام الغياب', lt.absentDays + ' يوم', lt.absentDays ? 'text-red-300' : 'text-white')}
        ${tile('إجمالي ساعات الشغل', dur0(lt.workMinutes))}
        ${tile('إجمالي مبيعاته', money0(lt.totalSales), 'text-gold')}
        ${tile('إجمالي عمولته', money0(lt.totalComm), 'text-gold')}
        ${tile('إجمالي السلف', money0(lt.advancesOnly), lt.advancesOnly ? 'text-red-300' : 'text-white')}
        ${tile('إجمالي خصم التأخير', money0(lt.lateDedPosted), lt.lateDedPosted ? 'text-red-300' : 'text-white')}
        ${tile('إجمالي المكافآت', money0(lt.bonusTotal), lt.bonusTotal ? 'text-emerald-300' : 'text-white')}
        ${tile('إجمالي الجزاءات', money0(lt.penaltyTotal), lt.penaltyTotal ? 'text-red-300' : 'text-white')}
        ${tile('إجمالي عدد فواتيره', lt.invCount)}
        ${tile('إجمالي المستحق له (صافي)', money0(lt.netPayable), 'text-gold')}
      </div>
      <p class="text-gray-500 text-[11px] leading-relaxed">يجمع هذا الإجمالي كل شهر كان فيه نشاط فعلي له (فواتير أو حضور أو سلف) منذ أول شهر سُجّل فيه، بنفس حساب الرواتب الشهري تمامًا.</p>
    </div>
    <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-1.5 text-xs">
      <h3 class="text-sm font-black text-gold mb-1">الراتب والعمولة — ${esc(m)}</h3>
      ${b.payType !== 'commission' && b.payType !== 'rent' && b.payType !== 'none' ? `<div class="flex justify-between"><span class="text-gray-400">الراتب الأساسي:</span><span class="text-white font-bold">${money0(c.baseSalary)}</span></div>` : ''}
      ${c.absentWithNotice > 0 ? `<div class="flex justify-between"><span class="text-gray-400">خصم غياب بإذن (${c.absentWithNotice} يوم × ${fmt(c.dailyRate)} ج.م):</span><span class="text-red-300 font-bold">- ${fmt(c.absenceDedWithNotice)} ج.م</span></div>` : ''}
      ${c.absentNoNotice > 0 ? `<div class="flex justify-between"><span class="text-gray-400">خصم غياب من غير إذن (${c.absentNoNotice} يوم × ${c.absentMult} × ${fmt(c.dailyRate)} ج.م):</span><span class="text-red-300 font-bold">- ${fmt(c.absenceDedNoNotice)} ج.م</span></div>` : ''}
      ${c.lateDeduction > 0 ? `<div class="flex justify-between"><span class="text-gray-400">خصم التأخير (${fmtDur(c.chargeMinutes)} بعد السماح × ${c.lateMult}):</span><span class="text-red-300 font-bold">- ${fmt(c.lateDeduction)} ج.م</span></div>` : ''}
      ${c.earlyDeduction > 0 ? `<div class="flex justify-between"><span class="text-gray-400">خصم انصراف مبكر (${fmtDur(c.earlyMin)} بعد السماح):</span><span class="text-red-300 font-bold">- ${fmt(c.earlyDeduction)} ج.م</span></div>` : ''}
      ${b.payType !== 'salary' && b.payType !== 'rent' && b.payType !== 'none' ? `<div class="flex justify-between"><span class="text-gray-400">عمولة الخدمات (${b.commissionPct || 0}%):</span><span class="text-gold font-bold">${money0(c.regularComm)}</span></div>` : ''}
      ${c.careComm > 0 ? `<div class="flex justify-between"><span class="text-gray-400">عمولة العناية والبشرة:</span><span class="text-gold font-bold">${fmt(c.careComm)} ج.م</span></div>` : ''}
      ${c.prodComm > 0 ? `<div class="flex justify-between"><span class="text-gray-400">عمولة المنتجات (مبيعات ${fmt(c.prodSales)}):</span><span class="text-gold font-bold">${fmt(c.prodComm)} ج.م</span></div>` : ''}
      ${c.sellComm > 0 ? `<div class="flex justify-between"><span class="text-gray-400">عمولة بيع لغيره:</span><span class="text-gold font-bold">${fmt(c.sellComm)} ج.م</span></div>` : ''}
      ${c.commWithdrawn > 0 ? `<div class="flex justify-between"><span class="text-gray-400">عمولة مسحوبة نقدًا مقدمًا (منفصلة عن السلف):</span><span class="text-sky-300 font-bold">- ${fmt(c.commWithdrawn)} ج.م</span></div>` : ''}
      ${b.payType === 'rent' ? `<div class="flex justify-between"><span class="text-gray-400">حصة الصالون (إيجار الكرسي، ${c.rentDays} يوم):</span><span class="text-red-300 font-bold">${money0(c.rentShare)}</span></div>` : ''}
      ${c.bonusTotal > 0 ? `<div class="flex justify-between"><span class="text-gray-400">مكافآت:</span><span class="text-emerald-300 font-bold">+ ${fmt(c.bonusTotal)} ج.م</span></div>` : ''}
      ${c.penaltyTotal > 0 ? `<div class="flex justify-between"><span class="text-gray-400">جزاءات:</span><span class="text-red-300 font-bold">- ${fmt(c.penaltyTotal)} ج.م</span></div>` : ''}
      ${lateDedPosted > 0 ? `<div class="flex justify-between"><span class="text-gray-400">خصم تأخير (اتسجل بزرار "اخصم التأخير"):</span><span class="text-red-300 font-bold">- ${fmt(lateDedPosted)} ج.م</span></div>` : ''}
      ${(appState.salonInfo.lateDeduct !== 'auto' && !lateDedPosted && c.chargeMinutes > 0) ? `<div class="flex justify-between"><span class="text-gray-500">تأخير لم يُخصم بعد (${fmtDur(c.chargeMinutes)} × ${c.lateMult}):</span><span class="text-amber-400 font-bold">${fmt(lateDeductionAmount(c.chargeMinutes, c.lateHourRate))} ج.م إذا تم خصمه</span></div>` : ''}
      ${advancesOnly > 0 ? `<div class="flex justify-between"><span class="text-gray-400">سلف هذا الشهر:</span><span class="text-red-300 font-bold">- ${fmt(advancesOnly)} ج.م</span></div>` : ''}
      <div class="flex justify-between border-t border-bordergold pt-2 mt-1 text-sm"><span class="font-black text-white">الصافي المستحق له:</span><span class="font-black text-gold">${fmt(c.netPayable)} ج.م</span></div>
    </div>
    <div class="bg-panelbg border border-bordergold rounded-2xl p-4 text-xs overflow-x-auto">
      <h3 class="text-sm font-black text-gold mb-2">يوم بيوم — ${esc(m)}</h3>
      ${days.length ? `<table class="w-full text-[11px] min-w-[480px]">
        <thead><tr class="text-gray-500 border-b border-bordergold"><th class="p-1.5 text-right font-bold">اليوم</th><th class="p-1.5 text-center font-bold">الحالة</th><th class="p-1.5 text-center font-bold">حضور</th><th class="p-1.5 text-center font-bold">انصراف</th><th class="p-1.5 text-center font-bold">تأخير محسوب</th><th class="p-1.5 text-center font-bold">خروج بدري محسوب</th></tr></thead>
        <tbody>${days.map(staffDayRow).join('')}</tbody>
      </table>` : '<p class="text-gray-500">لا توجد بيانات حضور مسجَّلة لهذا الشهر.</p>'}
      <p class="text-gray-500 text-[11px] leading-relaxed mt-2">${appState.salonInfo.lateMode === 'excess' ? 'القيم الظاهرة هنا للتأخير والانصراف المبكر هي الزيادة فقط عن فترة السماح الخاصة بالموظف؛ إذا ظهرت علامة (—) فهذا يعني أن القيمة كانت ضمن فترة السماح ولم يُحتسب عليها خصم.' : 'إذا كان التأخير أو الانصراف المبكر ضمن فترة السماح الخاصة بالموظف، تظهر علامة (—) ولا يُحتسب عليه خصم؛ أما إذا تجاوز فترة السماح، فيُحتسب كاملًا من بدايته (وليس الزيادة فقط).'}</p>
    </div>
    <div class="bg-panelbg border border-bordergold rounded-2xl p-4 text-xs">
      <h3 class="text-sm font-black text-gold mb-2">السلف والخصومات — ${esc(m)}</h3>
      ${advs.length ? advs.map(a => `<div class="flex justify-between border-t border-bordergold/40 pt-1.5 mt-1.5 first:border-0 first:mt-0 first:pt-0"><span class="text-gray-300">${esc(a.date || '')} - ${esc(a.reason || a.note || 'سلفة')}</span><span class="font-bold ${a.kind === 'penalty' ? 'text-red-300' : 'text-amber-300'}">${fmt(a.amount)} ج.م</span></div>`).join('') : '<p class="text-gray-500">لا توجد سلف لهذا الشهر.</p>'}
    </div>`;
}

// ---------- الحضور والانصراف (كل الموظفين في شهر واحد) ----------
function renderAttendanceReport() {
    const v = document.getElementById('rep-tab-attendance'); if (!v) return;
    if (!repPerm('attendance')) { v.innerHTML = '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 text-center text-gray-400 text-xs">هذا القسم مغلق أو غير مصرَّح لك بالوصول إليه.</div>'; return; }
    const m = payrollMonth;
    const allList = (appState.barbers || []).filter(b => !b.hidden);
    const skipped = allList.filter(b => b.att === false);
    v.innerHTML = `
    <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between flex-wrap gap-2">
        <h3 class="text-sm font-black text-gold">📋 الحضور والانصراف — ${esc(m)}</h3>
        <input type="month" class="pm-input bg-darkbg border border-bordergold rounded-lg px-2 py-1 text-xs text-white" value="${esc(m)}" onchange="setPayrollMonth(this.value); renderAttendanceReport();">
      </div>
      <input type="text" id="rep-attendance-search" value="${esc(repSearchQ.attendance)}" oninput="repSearchQ.attendance=this.value; repRenderAttendanceGrid();" placeholder="🔍 ابحث باسم الموظف..." class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-gold" />
      <div id="rep-attendance-grid"></div>
      ${skipped.length ? `<p class="text-gray-500 text-[11px] leading-relaxed">متابعة الحضور معطَّلة لهؤلاء الموظفين من إعداداتهم: ${skipped.map(b => esc(b.name)).join('، ')}.</p>` : ''}
      <p class="text-gray-500 text-[11px] leading-relaxed">يجمع هذا التقرير حضور وغياب وتأخير جميع الموظفين في شهر واحد. لمزيد من التفاصيل عن موظف معيّن (راتبه، سلفه، سجلّه الكامل)، افتح تقرير "الموظفين".</p>
    </div>`;
    repRenderAttendanceGrid();
}
function repRenderAttendanceGrid() {
    const grid = document.getElementById('rep-attendance-grid'); if (!grid) return;
    const m = payrollMonth, q = repNorm((repSearchQ.attendance || '').trim());
    const list = (appState.barbers || []).filter(b => !b.hidden && b.att !== false && (!q || repNorm(b.name).includes(q)));
    const invs = (appState.invoices || []).filter(i => !i.deleted && (i.date || '').startsWith(m));
    const rows = list.map(b => { const c = calculateStaffPayroll(b, invs); return { id: b.id, name: b.name, presentDays: c.presentDays, absentDays: c.absentDays, workMinutes: c.workMinutes, lateMinutes: c.lateMinutes, chargeMinutes: c.chargeMinutes, lateDays: c.lateDays }; });
    const tot = rows.reduce((a, r) => ({ present: a.present + r.presentDays, absent: a.absent + r.absentDays, work: a.work + r.workMinutes, late: a.late + r.lateMinutes, charge: a.charge + r.chargeMinutes }), { present: 0, absent: 0, work: 0, late: 0, charge: 0 });
    grid.innerHTML = rows.length ? `<div class="overflow-x-auto"><table class="w-full text-xs text-center border-collapse">
        <thead><tr class="text-gray-400 border-b border-bordergold">
          <th class="p-2 text-right">الموظف</th><th class="p-2">أيام حضور</th><th class="p-2">أيام غياب</th><th class="p-2">ساعات شغل</th><th class="p-2">تأخير</th>
        </tr></thead>
        <tbody>
          ${rows.map(r => `<tr class="border-b border-bordergold/30">
            <td class="p-2 text-right font-bold text-white">${esc(r.name)}</td>
            <td class="p-2 text-emerald-400 font-bold">${r.presentDays}</td>
            <td class="p-2 ${r.absentDays > 0 ? 'text-red-300' : 'text-gray-500'} font-bold">${r.absentDays}</td>
            <td class="p-2 text-gray-300">${fmtDur(r.workMinutes)}</td>
            <td class="p-2 ${r.chargeMinutes ? 'text-amber-300' : 'text-gray-500'}">${r.lateDays ? r.lateDays + ' يوم • ' : ''}${fmtDur(r.lateMinutes)}</td>
          </tr>`).join('')}
        </tbody>
        <tfoot><tr class="border-t-2 border-gold/40 font-black text-gold">
          <td class="p-2 text-right">الإجمالي</td><td class="p-2">${tot.present}</td><td class="p-2">${tot.absent}</td><td class="p-2">${fmtDur(tot.work)}</td><td class="p-2">${fmtDur(tot.late)}</td>
        </tr></tfoot>
      </table></div>` : (q ? '<p class="text-gray-400 text-xs text-center py-4">لا توجد نتائج لـ "' + esc(repSearchQ.attendance) + '".</p>' : '<p class="text-gray-400 text-xs text-center py-4">لا يوجد موظفون تتم متابعة حضورهم حاليًا.</p>');
}

// ---------- المرتبات (ملخص شهري لكل الموظفين، مبني على calculateStaffPayroll زي كل مكان تاني في البرنامج) ----------
function renderPayrollReport() {
    const v = document.getElementById('rep-tab-payroll'); if (!v) return;
    if (!repPerm('payroll')) { v.innerHTML = '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 text-center text-gray-400 text-xs">هذا القسم مغلق أو غير مصرَّح لك بالوصول إليه.</div>'; return; }
    const m = payrollMonth;
    v.innerHTML = `
    <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3">
      <div class="flex items-center justify-between flex-wrap gap-2">
        <h3 class="text-sm font-black text-gold">💰 المرتبات — ${esc(m)}</h3>
        <input type="month" class="pm-input bg-darkbg border border-bordergold rounded-lg px-2 py-1 text-xs text-white" value="${esc(m)}" onchange="setPayrollMonth(this.value); renderPayrollReport();">
      </div>
      <input type="text" id="rep-payroll-search" value="${esc(repSearchQ.payroll)}" oninput="repSearchQ.payroll=this.value; repRenderPayrollGrid();" placeholder="🔍 ابحث باسم الموظف..." class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-gold" />
      <div id="rep-payroll-grid"></div>
      <p class="text-gray-500 text-[11px] leading-relaxed">الراتب الأساسي هنا قبل أي خصم. خصم الغياب وخصم التأخير معروضان كل واحد على حدة. عمود العمولة يعرض إجمالي ما حقّقه الموظف؛ وإذا سحب جزءًا منها نقدًا مقدمًا (زر "سحب عمولة")، يظهر ذلك أسفل المبلغ ويُخصم من الصافي حتى لا يُحتسب مرتين. الصافي المستحق = الراتب الأساسي − خصم الغياب − خصم التأخير + العمولة المتبقية (بعد خصم ما سُحب نقدًا) + المكافآت − الجزاءات − السلف المسحوبة هذا الشهر. لمزيد من التفاصيل عن موظف معيّن، افتح تقرير "الموظفين".</p>
    </div>
    <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 mt-3">
      <div class="flex items-center justify-between flex-wrap gap-2">
        <h3 class="text-sm font-black text-gold">💵 كل عمليات سحب العمولة — ${esc(m)}</h3>
        <button onclick="printCommWithdrawalsReport()" class="px-3 py-1.5 rounded-xl border border-gold/40 bg-golddark text-gold hover:bg-gold hover:text-black text-xs font-bold transition"><i class="fa-solid fa-print ml-1"></i> طباعة</button>
      </div>
      <div id="rep-commw-grid"></div>
      <p class="text-gray-500 text-[11px] leading-relaxed">تقرير مستقل يجمع كل عمليات سحب العمولة نقدًا لكل الموظفين في شهر واحد (منفصل عن السلف تمامًا)، مع تاريخ كل عملية ومصدرها (الدرج أو الخزنة).</p>
    </div>`;
    repRenderPayrollGrid();
    repRenderCommWGrid();
}
// تقرير مستقل يجمع كل عمليات سحب العمولة لكل الموظفين في شهر واحد (طلب صاحب الصالون: "تقارير كاملة، كل حاجة لوحدها")
function repRenderCommWGrid() {
    const grid = document.getElementById('rep-commw-grid'); if (!grid) return;
    const m = payrollMonth;
    const rows = (appState.commWithdrawals || []).filter(x => (x.date || '').startsWith(m)).sort((a, b) => (b.at || b.date).localeCompare(a.at || a.date));
    const tot = rows.reduce((t, x) => t + Number(x.amount || 0), 0);
    grid.innerHTML = rows.length ? `<div class="overflow-x-auto"><table class="w-full text-xs text-center border-collapse">
        <thead><tr class="text-gray-400 border-b border-bordergold">
          <th class="p-2 text-right">التاريخ</th><th class="p-2 text-right">الموظف</th><th class="p-2">المبلغ</th><th class="p-2">المصدر</th><th class="p-2 text-right">ملاحظة</th><th class="p-2"></th>
        </tr></thead>
        <tbody>
          ${rows.map(r => `<tr class="border-b border-bordergold/30">
            <td class="p-2 text-right text-gray-300">${esc(r.date)}</td>
            <td class="p-2 text-right font-bold text-white">${esc(r.staffName)}</td>
            <td class="p-2 font-black text-sky-300">${fmt(r.amount)}</td>
            <td class="p-2 text-gray-400">${r.src === 'drawer' ? 'الدرج' : 'الخزنة'}</td>
            <td class="p-2 text-right text-gray-400">${esc(r.note || '-')}</td>
            <td class="p-2">${currentUser?.permissions?.finEdit ? `<button onclick="finDelCommWithdraw('${r.id}')" class="text-red-400 hover:text-red-300"><i class="fa-solid fa-trash"></i></button>` : ''}</td>
          </tr>`).join('')}
        </tbody>
        <tfoot><tr class="border-t-2 border-gold/40 font-black text-gold">
          <td class="p-2 text-right" colspan="2">الإجمالي</td><td class="p-2">${fmt(tot)}</td><td class="p-2" colspan="3"></td>
        </tr></tfoot>
      </table></div>` : '<p class="text-gray-400 text-xs text-center py-4">لا توجد عمليات سحب عمولة مسجَّلة في هذا الشهر.</p>';
}
function printCommWithdrawalsReport() {
    const m = payrollMonth;
    const rows = (appState.commWithdrawals || []).filter(x => (x.date || '').startsWith(m)).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const tot = rows.reduce((t, x) => t + Number(x.amount || 0), 0);
    const R = (a, b, c, d, cls = '') => `<tr class="${cls}"><td>${a}</td><td>${b}</td><td class="n">${c}</td><td>${d}</td></tr>`;
    const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تقرير سحب العمولة - ${esc(m)}</title><style>body{font-family:Tahoma,Arial,sans-serif;margin:24px;color:#111}h1{margin:0;font-size:22px;letter-spacing:2px}.m{color:#555;font-size:12px;margin-bottom:14px}table{width:100%;border-collapse:collapse;font-size:13px}td,th{padding:5px 6px;border-bottom:1px solid #ccc;text-align:right}th{color:#555;font-weight:normal}.n{text-align:left;white-space:nowrap}.tot td{font-weight:bold;border-top:2px solid #111;font-size:15px}</style></head><body><h1>${esc((appState.salonInfo?.name || 'صالوني').toUpperCase())}</h1><div class="m">تقرير سحب العمولة نقدًا (منفصل عن السلف) - شهر ${esc(m)}</div>
<table><thead><tr><th>التاريخ</th><th>الموظف</th><th>المبلغ</th><th>المصدر / ملاحظة</th></tr></thead><tbody>${rows.map(r => R(esc(r.date), esc(r.staffName), fmt(r.amount) + ' ج.م', esc(r.src === 'drawer' ? 'الدرج' : 'الخزنة') + (r.note ? ' - ' + esc(r.note) : ''))).join('') || R('لا توجد عمليات', '', '', '')}</tbody><tfoot>${R('الإجمالي', '', fmt(tot) + ' ج.م', '', 'tot')}</tfoot></table>
<script>onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`;
    const w = window.open('', '_blank'); if (!w) return showToast('اسمح بالنوافذ المنبثقة عشان تطبع التقرير', 'error');
    w.document.write(window.i18nHtml ? window.i18nHtml(html) : html); w.document.close();
}
function repRenderPayrollGrid() {
    const grid = document.getElementById('rep-payroll-grid'); if (!grid) return;
    const q = repNorm((repSearchQ.payroll || '').trim());
    const m = payrollMonth, invs = (appState.invoices || []).filter(i => !i.deleted && (i.date || '').startsWith(m));
    const list = (appState.barbers || []).filter(b => !q || repNorm(b.name).includes(q))
        .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    const rows = list.map(b => {
        const c = calculateStaffPayroll(b, invs);
        const payType = b.payType || 'commission', noBase = (payType === 'commission' || payType === 'rent' || payType === 'none');
        const lateDed = (c.lateDeduction || 0) + (c.earlyDeduction || 0) + (c.lateDedPosted || 0);
        const commPct = (payType === 'commission' || payType === 'both') ? (b.commissionPct || 0) : null;
        return { id: b.id, name: b.name, role: roleLabel(b.role || 'barber'), payType, base: noBase ? 0 : c.baseSalary, comm: c.totalComm, commWithdrawn: c.commWithdrawn || 0, commPct, bonus: c.bonusTotal, absenceDed: c.absenceDeduction || 0, lateDed, penalty: c.penaltyTotal, adv: c.advancesOnly, net: c.netPayable };
    });
    const tot = rows.reduce((a, r) => ({ base: a.base + r.base, comm: a.comm + r.comm, commWithdrawn: a.commWithdrawn + r.commWithdrawn, bonus: a.bonus + r.bonus, absenceDed: a.absenceDed + r.absenceDed, lateDed: a.lateDed + r.lateDed, penalty: a.penalty + r.penalty, adv: a.adv + r.adv, net: a.net + r.net }), { base: 0, comm: 0, commWithdrawn: 0, bonus: 0, absenceDed: 0, lateDed: 0, penalty: 0, adv: 0, net: 0 });
    grid.innerHTML = rows.length ? `<div class="overflow-x-auto"><table class="w-full text-xs text-center border-collapse">
        <thead><tr class="text-gray-400 border-b border-bordergold">
          <th class="p-2 text-right">الموظف</th><th class="p-2">الوظيفة</th><th class="p-2">الراتب الأساسي</th><th class="p-2">العمولة</th><th class="p-2">المكافآت</th><th class="p-2">خصم الغياب</th><th class="p-2">خصم التأخير</th><th class="p-2">الجزاءات</th><th class="p-2">السلف</th><th class="p-2">الصافي المستحق</th><th class="p-2">كشف حساب</th>
        </tr></thead>
        <tbody>
          ${rows.map(r => `<tr class="border-b border-bordergold/30">
            <td class="p-2 text-right font-bold text-white">${esc(r.name)}</td>
            <td class="p-2 text-gray-400">${esc(r.role)}</td>
            <td class="p-2 text-gray-300">${r.payType === 'commission' || r.payType === 'rent' || r.payType === 'none' ? '—' : fmt(r.base)}</td>
            <td class="p-2 text-gray-300">${r.comm > 0 || r.commWithdrawn > 0 ? fmt(r.comm) + (r.commPct ? `<div class="text-[10px] text-gray-500 font-normal">نسبة ${r.commPct}٪</div>` : '') + (r.commWithdrawn > 0 ? `<div class="text-[10px] ${r.commWithdrawn > r.comm ? 'text-red-400' : 'text-sky-400'} font-normal">منها ${fmt(r.commWithdrawn)} مسحوبة نقدًا${r.commWithdrawn > r.comm ? ' (أكثر من العمولة الحالية)' : ''}</div>` : '') : '—'}</td>
            <td class="p-2 ${r.bonus ? 'text-emerald-300' : 'text-gray-500'}">${r.bonus ? fmt(r.bonus) : '—'}</td>
            <td class="p-2 ${r.absenceDed ? 'text-red-300' : 'text-gray-500'}">${r.absenceDed ? '- ' + fmt(r.absenceDed) : '—'}</td>
            <td class="p-2 ${r.lateDed ? 'text-red-300' : 'text-gray-500'}">${r.lateDed ? '- ' + fmt(r.lateDed) : '—'}</td>
            <td class="p-2 ${r.penalty ? 'text-red-300' : 'text-gray-500'}">${r.penalty ? '- ' + fmt(r.penalty) : '—'}</td>
            <td class="p-2 ${r.adv ? 'text-amber-300' : 'text-gray-500'}">${r.adv ? '- ' + fmt(r.adv) : '—'}</td>
            <td class="p-2 font-black text-gold">${fmt(r.net)}</td>
            <td class="p-2"><button onclick="printStatement('${r.id}')" class="px-2.5 py-1 rounded-lg border border-gold/40 bg-golddark text-gold hover:bg-gold hover:text-black text-[11px] font-bold transition whitespace-nowrap"><i class="fa-solid fa-print ml-1"></i>طباعة</button></td>
          </tr>`).join('')}
        </tbody>
        <tfoot><tr class="border-t-2 border-gold/40 font-black text-gold">
          <td class="p-2 text-right">الإجمالي</td><td class="p-2"></td><td class="p-2">${fmt(tot.base)}</td><td class="p-2">${fmt(tot.comm)}${tot.commWithdrawn > 0 ? `<div class="text-[10px] text-sky-400 font-normal">منها ${fmt(tot.commWithdrawn)} مسحوبة نقدًا</div>` : ''}</td><td class="p-2">${fmt(tot.bonus)}</td><td class="p-2">${fmt(tot.absenceDed)}</td><td class="p-2">${fmt(tot.lateDed)}</td><td class="p-2">${fmt(tot.penalty)}</td><td class="p-2">${fmt(tot.adv)}</td><td class="p-2">${fmt(tot.net)}</td><td class="p-2"></td>
        </tr></tfoot>
      </table></div>` : (q ? '<div class="text-gray-400 text-xs text-center py-4">لا توجد نتائج لـ "' + esc(repSearchQ.payroll) + '".</div>' : '<p class="text-gray-400 text-xs text-center py-4">لا يوجد موظفون مسجّلون بعد.</p>');
}

// ---------- المنتجات ----------
function productLifetimeStats(id) {
    const p = prodById(id); if (!p) return null;
    let sales = 0, qty = 0, cost = 0, comm = 0, invCount = 0;
    (appState.invoices || []).forEach(inv => {
        if (inv.deleted) return; let had = false; const f = invFactor(inv);
        (inv.items || []).forEach(it => {
            if (it.kind !== 'product' || it.itemId !== id) return; had = true;
            const t = it.price * it.qty * f; sales += t; qty += it.qty; cost += Number(it.cost || 0) * it.qty;
            const sellerId = it.sellerId !== undefined ? it.sellerId : inv.barberId;
            if (sellerId) comm += t * (it.commPct !== undefined && it.commPct !== '' ? Number(it.commPct) : Number(appState.prodCommPct || 0)) / 100;
        });
        if (had) invCount++;
    });
    const purchased = (appState.stockIn || []).filter(s => s.itemId === id).reduce((t, s) => t + Math.max(0, Number(s.qty || 0)), 0);
    return { p, sales, qty, cost, comm, net: sales - cost - comm, purchased, remaining: stockOf(id), invCount };
}
function renderProductReportList() {
    const v = document.getElementById('rep-tab-products'); if (!v) return;
    if (!repPerm('products')) { v.innerHTML = '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 text-center text-gray-400 text-xs">المنتجات مش مفعّلة في البرنامج ده.</div>'; return; }
    v.innerHTML = `<div class="mb-3"><input type="text" id="rep-products-search" value="${esc(repSearchQ.products)}" oninput="repSearchQ.products=this.value; repRenderProductsGrid();" placeholder="🔍 ابحث باسم المنتج..." class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-gold" /></div>`
        + '<div id="rep-products-grid"></div>';
    repRenderProductsGrid();
}
function repRenderProductsGrid() {
    const grid = document.getElementById('rep-products-grid'); if (!grid) return;
    const q = repNorm((repSearchQ.products || '').trim());
    const list = (appState.products || []).slice()
        .filter(p => !q || repNorm(p.name).includes(q))
        .sort((a, b) => (a.hidden ? 1 : 0) - (b.hidden ? 1 : 0) || a.name.localeCompare(b.name, 'ar'));
    grid.innerHTML = '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">' + (list.map(p => {
        const st = stockOf(p.id);
        return `<button onclick="renderProductReportDetail('${p.id}')" class="text-right bg-panelbg border border-bordergold rounded-2xl p-4 hover:border-gold transition ${p.hidden ? 'opacity-50' : ''}">
            <div class="flex items-center justify-between"><b class="text-white text-sm">${esc(p.name)}</b><b class="${st <= 0 ? 'text-red-400' : 'text-emerald-400'} text-sm">${st}</b></div>
            <div class="text-[11px] text-gray-400 mt-1">بيع ${fmt(p.price)} ج.م${p.expiry ? ' • صلاحية ' + esc(p.expiry) : ''}</div>
        </button>`;
    }).join('') || (q ? '<div class="text-gray-400 text-xs">لا توجد نتائج لـ "' + esc(repSearchQ.products) + '".</div>' : '<div class="text-gray-400 text-xs">لا توجد منتجات مسجّلة بعد.</div>')) + '</div>';
}
function renderProductReportDetail(id) {
    const v = document.getElementById('rep-tab-products'); if (!v) return;
    const s = productLifetimeStats(id); if (!s) { renderProductReportList(); return; }
    const tile = (t, val, cl) => `<div class="bg-darkbg border border-bordergold rounded-xl p-3"><div class="text-gray-400 text-[11px]">${t}</div><div class="${cl || 'text-white'} font-black text-base">${val}</div></div>`;
    const expWarn = s.p.expiry ? (s.p.expiry < getTodayISO() ? 'text-red-300' : (new Date(s.p.expiry) - Date.now() < 30 * 864e5 ? 'text-amber-300' : 'text-white')) : 'text-gray-500';
    v.innerHTML = `<div class="flex items-center gap-2"><button onclick="renderProductReportList()" class="px-3 py-1.5 rounded-xl border border-bordergold bg-darkbg text-gray-300 text-xs font-bold">← رجوع</button></div>
    <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3">
      <h2 class="text-base font-black text-white">${esc(s.p.name)}</h2>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        ${tile('المتاح الآن', s.remaining, s.remaining <= 0 ? 'text-red-400' : 'text-emerald-400')}
        ${tile('إجمالي اتشرى (كل الوقت)', s.purchased)}
        ${tile('إجمالي اتباع (كل الوقت)', s.qty)}
        ${tile('مبيعات (كل الوقت)', fmt(s.sales) + ' ج.م', 'text-gold')}
        ${tile('صافي الربح (بعد التكلفة وعمولة المصفف)', fmt(s.net) + ' ج.م', s.net >= 0 ? 'text-emerald-300' : 'text-red-300')}
        ${tile('عمولة المصفف المدفوعة', fmt(s.comm) + ' ج.م')}
        ${tile('تاريخ الصلاحية', s.p.expiry || '—', expWarn)}
        ${tile('عدد الفواتير اللي فيها', s.invCount)}
      </div>
      <p class="text-gray-500 text-[11px] leading-relaxed">صافي الربح = المبيعات − تكلفة الشراء − عمولة المصفف، محسوبًا منذ إضافة المنتج وحتى الآن.</p>
    </div>`;
}

// ---------- الخدمات ----------
function serviceLifetimeStats(itemId) {
    const svc = (appState.catalog || []).find(c => c.id === itemId); if (!svc) return null;
    let qty = 0, revenue = 0, comm = 0, invCount = 0;
    (appState.invoices || []).forEach(inv => {
        if (inv.deleted) return; let had = false; const f = invFactor(inv);
        (inv.items || []).forEach(it => {
            if (it.kind === 'product' || it.itemId !== itemId) return; had = true;
            const t = it.price * it.qty * f; qty += it.qty; revenue += t;
            if (it.category === 'cat_cafe' || it.noComm) return;
            const doer = it.doerId || inv.barberId, st = (appState.barbers || []).find(b => b.id === doer);
            if (!st) return;
            const payType = st.payType || 'commission'; if (payType === 'none' || payType === 'rent') return;
            const care = isCareCat(it.category);
            const pct = (it.doerPct !== undefined && it.doerPct !== '' && it.doerPct !== null) ? Number(it.doerPct)
                : (it.commPct !== undefined && it.commPct !== '' && it.commPct !== null) ? Number(it.commPct)
                    : (care ? (Number(st.skinPct || 0) > 0 ? Number(st.skinPct) : Number(st.commissionPct || 0)) : Number(st.commissionPct || 0));
            comm += t * pct / 100;
        });
        if (had) invCount++;
    });
    return { svc, qty, revenue, comm, net: revenue - comm, invCount };
}
function renderServiceReportList() {
    const v = document.getElementById('rep-tab-services'); if (!v) return;
    v.innerHTML = `<div class="mb-3"><input type="text" id="rep-services-search" value="${esc(repSearchQ.services)}" oninput="repSearchQ.services=this.value; repRenderServicesGrid();" placeholder="🔍 ابحث باسم الخدمة..." class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-gold" /></div>`
        + '<div id="rep-services-grid"></div>';
    repRenderServicesGrid();
}
function repRenderServicesGrid() {
    const grid = document.getElementById('rep-services-grid'); if (!grid) return;
    const q = repNorm((repSearchQ.services || '').trim());
    const cats = (appState.categories || []).filter(c => c.id !== PROD_CAT);
    const bySvc = {};
    (appState.catalog || []).forEach(s => {
        if (s.category === PROD_CAT) return;
        if (q && !repNorm(s.name).includes(q)) return;
        (bySvc[s.category] = bySvc[s.category] || []).push(s);
    });
    const html = cats.filter(c => (bySvc[c.id] || []).length).map(c => `
      <div class="bg-panelbg border border-bordergold rounded-2xl p-4">
        <h3 class="text-sm font-black text-gold mb-2">${esc(c.name)}</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          ${(bySvc[c.id] || []).map(s => `<button onclick="renderServiceReportDetail('${s.id}')" class="text-right bg-darkbg border border-bordergold rounded-xl px-3 py-2 hover:border-gold transition">
            <div class="flex items-center justify-between"><span class="text-white text-xs font-bold">${esc(s.name)}</span><span class="text-gray-400 text-xs">${fmt(s.price)} ج.م</span></div>
          </button>`).join('')}
        </div>
      </div>`).join('');
    grid.innerHTML = html || (q ? '<div class="text-gray-400 text-xs">لا توجد نتائج لـ "' + esc(repSearchQ.services) + '".</div>' : '<div class="text-gray-400 text-xs">لا توجد خدمات مسجّلة بعد.</div>');
}
function renderServiceReportDetail(itemId) {
    const v = document.getElementById('rep-tab-services'); if (!v) return;
    const s = serviceLifetimeStats(itemId); if (!s) { renderServiceReportList(); return; }
    const tile = (t, val, cl) => `<div class="bg-darkbg border border-bordergold rounded-xl p-3"><div class="text-gray-400 text-[11px]">${t}</div><div class="${cl || 'text-white'} font-black text-base">${val}</div></div>`;
    v.innerHTML = `<div class="flex items-center gap-2"><button onclick="renderServiceReportList()" class="px-3 py-1.5 rounded-xl border border-bordergold bg-darkbg text-gray-300 text-xs font-bold">← رجوع</button></div>
    <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3">
      <h2 class="text-base font-black text-white">${esc(s.svc.name)}</h2>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
        ${tile('اتعملت كام مرة (كل الوقت)', s.qty)}
        ${tile('عدد الفواتير اللي فيها', s.invCount)}
        ${tile('إيراد (كل الوقت)', fmt(s.revenue) + ' ج.م', 'text-gold')}
        ${tile('عمولة المصففين المدفوعة', fmt(s.comm) + ' ج.م')}
        ${tile('صافي للصالون', fmt(s.net) + ' ج.م', s.net >= 0 ? 'text-emerald-300' : 'text-red-300')}
      </div>
      <p class="text-gray-500 text-[11px] leading-relaxed">صافي الصالون = الإيراد ناقص عمولة المصففين، محسوبًا بنسب المصففين الحالية (إذا تغيّرت نسبة أحدهم، يُحتسب بنسبته الحالية لا القديمة).</p>
    </div>`;
}

// ---------- الشركاء ----------
function renderPartnersReport() {
    const v = document.getElementById('rep-tab-partners'); if (!v) return;
    if (!repPerm('partners')) { v.innerHTML = '<div class="bg-panelbg border border-bordergold rounded-2xl p-4 text-center text-gray-400 text-xs">مش مصرح لك بتقارير الشركاء.</div>'; return; }
    const r = ptCalc();
    const tile = (t, val, cl) => `<div class="bg-darkbg border border-bordergold rounded-xl p-3"><div class="text-gray-400 text-[11px]">${t}</div><div class="${cl || 'text-white'} font-black text-base">${val}</div></div>`;
    v.innerHTML = `<div class="bg-panelbg border border-gold/50 rounded-2xl p-4 space-y-3">
        <h3 class="text-sm font-black text-gold">📊 إجمالي إدارة الصالون (كل الوقت)</h3>
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
          ${tile('إجمالي اللي اتصرف على الصالون', fmt(r.total) + ' ج.م', 'text-gold')}
          ${tile('نصيب كل شريك بالتساوي', fmt(r.share) + ' ج.م')}
          ${tile('عدد الشركاء', r.rows.length)}
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        ${r.rows.map(x => `<button onclick="switchTab('partners');if(typeof ptView==='function')ptView('${x.p.id}')" class="text-right bg-panelbg border border-bordergold rounded-2xl p-4 hover:border-gold transition space-y-1.5">
          <div class="flex items-center justify-between"><b class="text-white text-sm">${esc(x.p.name)}</b>${x.unconf ? '<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-950/50 border border-amber-700/50 text-amber-300">' + x.unconf + ' لم يؤكد</span>' : ''}</div>
          <div class="text-[11px] text-gray-400">حصته المتفق عليها: <b class="text-gray-200">${fmt(x.p.target || 0)} ج.م</b></div>
          <div class="grid grid-cols-2 gap-1.5 text-[11px]">
            <div class="bg-darkbg rounded-lg px-2 py-1"><span class="text-gray-500">دفعه للموردين</span><br><b class="text-white">${fmt(x.paid)} ج.م</b></div>
            <div class="bg-darkbg rounded-lg px-2 py-1"><span class="text-gray-500">سلّم لشركاء</span><br><b class="text-white">${fmt(x.sent)} ج.م</b></div>
            <div class="bg-darkbg rounded-lg px-2 py-1"><span class="text-gray-500">استلم من شركاء</span><br><b class="text-white">${fmt(x.recv)} ج.م</b></div>
            <div class="bg-darkbg rounded-lg px-2 py-1"><span class="text-gray-500">بنوده</span><br><b class="text-white">${x.n}</b></div>
          </div>
          <div class="flex justify-between bg-gold/10 border border-gold/30 rounded-lg px-2.5 py-1.5 text-xs"><b class="text-white">إجمالي مساهمته الصافية</b><b class="text-gold">${fmt(x.net)} ج.م</b></div>
          <div class="flex justify-between rounded-lg px-2.5 py-1.5 text-xs ${x.rem > 0 ? 'bg-amber-950/40' : 'bg-emerald-950/40'}"><b class="text-white">${x.rem > 0 ? 'المتبقي عليه' : 'زيادة عن حصته'}</b><b class="${x.rem > 0 ? 'text-amber-300' : 'text-emerald-300'}">${fmt(Math.abs(x.rem))} ج.م</b></div>
        </button>`).join('') || '<div class="text-gray-400 text-xs">لا يوجد شركاء مضافون بعد.</div>'}
      </div>
      <p class="text-gray-500 text-[11px] leading-relaxed px-1">دوس على أي شريك عشان تفتح كشف حسابه الكامل بكل بنوده وتحويلاته.</p>`;
}
