// ===================== نمو الصالون: واتساب العملاء، نقاط الولاء، مصاريف ثابتة، تنبيهات، ربح بعد المرتبات =====================
const gwInp = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white', gwLbl = 'block text-gray-400 mb-1 text-xs';
const gwCard = 'bg-panelbg border border-bordergold rounded-2xl p-4 space-y-2 text-xs';
const GW_WA = '<svg width="16" height="16" aria-hidden="true"><use href="#wa-ic"/></svg>';

// ---------- واتساب العملاء ----------
function gwPhone(p) {
    let d = String(p || '').replace(/[٠-٩]/g, x => '٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '20' + d.slice(1);
    return d.length >= 10 ? d : '';
}
function gwClientInfo(phone) {
    let last = '', visits = 0, spent = 0, name = '';
    appState.invoices.filter(i => !i.deleted && i.clientPhone === phone).forEach(i => { visits++; spent += Number(i.total || 0); name = i.clientName || name; if (!last || i.date > last) last = i.date; });
    const c = (appState.clients || []).find(x => x.phone === phone); if (c) name = c.name || name;
    const days = last ? Math.floor((Date.now() - new Date(last + 'T12:00:00').getTime()) / 864e5) : null;
    return { last, visits, spent, name, days };
}
function gwGreet() { const h = new Date().getHours(); return h < 12 ? 'صباح الخير' : 'مساء الخير'; }
function gwMsg(phone, kind) {
    const i = gwClientInfo(phone), nm = (i.name || '').split(' ')[0] || '', salon = (appState.salonInfo && appState.salonInfo.name) || 'الصالون';
    if (kind === 'miss' || (i.days !== null && i.days >= 21)) return `${gwGreet()} يا ${nm} 🌹\nعامل إيه؟ يا رب تكون بخير وكل أمورك تمام.\nلقيناك غايب عننا من فترة ووحشتنا، وحبينا نطمّن عليك 😊\nهل في حاجة ضايقتك عندنا أو كان في شيء مش عاجبك؟ قولنا بكل صراحة، رأيك يهمنا وهنصلحه فوراً.\nبابنا مفتوح لك في أي وقت، وبانتظارك بكل مودة ومحبة 💛\n${salon}`;
    return `${gwGreet()} يا ${nm} 🌹\nنورتنا في ${salon}، يا رب تكون كل حاجة عجبتك.\nلو في أي ملاحظة أو حاجة نقدر نعملها أحسن، قولنا. وبانتظارك في أي وقت 💛`;
}
function gwWaDlg(phone) {
    const i = gwClientInfo(phone), num = gwPhone(phone); if (!num) { showToast('رقم الموبايل غير صالح', 'error'); return; }
    const t = typeof i.days === 'number' ? (i.days === 0 ? 'زارنا النهارده' : `آخر زيارة من ${i.days} يوم`) : 'لسه مجاش';
    askBox('رسالة واتساب لـ ' + esc(i.name || phone), `<p class="text-gray-400 text-xs">${t}. تقدر تعدّل الرسالة قبل الإرسال.</p><textarea id="gw-msg" rows="9" class="${gwInp} leading-relaxed">${esc(gwMsg(phone))}</textarea>`, () => {
        window.open('https://wa.me/' + num + '?text=' + encodeURIComponent(byId('gw-msg').value), '_blank');
    }, 'فتح واتساب');
}
let gwMinDays = 0;
function gwSetMin(d) { gwMinDays = d; renderClientsTable(); gwClientPills(); }
function gwClientPills() {
    const inp = byId('clients-search-input'); if (!inp) return; let w = byId('gw-cli-pills');
    if (!w) { w = document.createElement('div'); w.id = 'gw-cli-pills'; w.className = 'flex flex-wrap gap-2 py-2'; inp.insertAdjacentElement('afterend', w); }
    const p = (d, l) => `<button onclick="gwSetMin(${d})" class="set-pill ${gwMinDays === d ? 'on' : ''}">${l}</button>`;
    w.innerHTML = p(0, 'كل العملاء') + p(30, 'غايبين +30 يوم') + p(45, '+45 يوم') + p(90, '+90 يوم');
}
// ---------- نقاط الولاء: نقطة لكل 10 ج، وكل 100 نقطة = خصم 50 ج ----------
const gwLoy = () => Object.assign({ per: 10, pts: 100, egp: 50 }, appState.loyalty || {});
function gwPoints(phone, spent) { const L = gwLoy(), used = (appState.loyaltyUsed || {})[phone] || 0; return Math.max(0, Math.floor(spent / L.per) - used); }
function gwRedeem(phone) {
    const L = gwLoy(), i = gwClientInfo(phone), pts = gwPoints(phone, i.spent);
    if (pts < L.pts) { showToast(`رصيد النقاط ${pts}، والاستبدال من ${L.pts} نقطة`, 'error'); return; }
    askConfirm(`${esc(i.name || phone)} معاه ${pts} نقطة. تستبدل ${L.pts} نقطة بخصم ${L.egp} ج؟ اخصم المبلغ ده في فاتورته.`, () => {
        appState.loyaltyUsed = appState.loyaltyUsed || {}; appState.loyaltyUsed[phone] = (appState.loyaltyUsed[phone] || 0) + L.pts;
        logAudit(`استبدال نقاط ولاء: ${i.name || phone} (${L.pts} نقطة = ${L.egp} ج)`); saveState(); renderClientsTable(); showToast(`تم. اخصم ${L.egp} ج من فاتورته`);
    });
}
// ---------- مصاريف ثابتة متكررة ----------
function gwRecurRun() {
    if (!currentUser || !appState.recurring || !appState.recurring.length) return false;
    appState.finExpenses = appState.finExpenses || []; let added = false; const now = new Date(), ids = new Set(appState.finExpenses.map(e => e.id));
    appState.recurring.forEach(r => {
        let y = r.sy, m = r.sm;
        while (y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth())) {
            const due = new Date(y, m, Math.min(28, r.day || 1)), id = 'rc_' + r.id + '_' + y + '-' + (m + 1);
            if (due <= now && !ids.has(id)) { appState.finExpenses.unshift({ id, date: dwISO(due), item: r.name, amount: Number(r.amount), note: 'مصروف ثابت متكرر', src: 'none', shiftId: '', at: due.toISOString(), recur: true }); ids.add(id); added = true; }
            m++; if (m > 11) { m = 0; y++; }
        }
    });
    return added;
}
function gwRecurDlg() {
    askBox('مصروف ثابت شهري', `<div class="space-y-2"><div><label class="${gwLbl}">البند (إيجار، كهرباء، إنترنت...)</label><input id="gr-n" class="${gwInp}"></div><div class="grid grid-cols-2 gap-2"><div><label class="${gwLbl}">المبلغ</label><input id="gr-a" type="number" inputmode="decimal" class="${gwInp}"></div><div><label class="${gwLbl}">يوم الشهر (1-28)</label><input id="gr-d" type="number" min="1" max="28" class="${gwInp}" value="1"></div></div><p class="text-gray-500 text-xs leading-relaxed">بيتسجل لوحده كل شهر في المصاريف ويدخل في حساب كسبت وصرفت والأرباح. مش بيخصم من الدرج ولا الخزنة، فادفعه من الخزنة بإيدك لو عايز.</p></div>`, () => {
        const n = byId('gr-n').value.trim(), a = Number(byId('gr-a').value), d = Math.max(1, Math.min(28, Number(byId('gr-d').value) || 1));
        if (!n || !(a > 0)) { showToast('اكتب البند والمبلغ', 'error'); return false; }
        const t = new Date(); (appState.recurring = appState.recurring || []).push({ id: 'r' + Date.now().toString(36), name: n, amount: a, day: d, sy: t.getFullYear(), sm: t.getMonth() });
        logAudit(`مصروف ثابت: ${n} ${a}`); gwRecurRun(); saveState(); finRefresh(); showToast('تم. هيتسجل كل شهر');
    }, 'حفظ');
}
function gwRecurDel(id) { askConfirm('توقف المصروف الثابت ده؟ اللي اتسجل قبل كده هيفضل.', () => { appState.recurring = (appState.recurring || []).filter(r => r.id !== id); saveState(); finRefresh(); }); }
function gwFinCard() {
    const host = byId('fin-p-log'); if (!host) return; let c = byId('gw-rec');
    if (!c) { c = document.createElement('div'); c.id = 'gw-rec'; c.className = gwCard; host.appendChild(c); }
    const L = appState.recurring || [];
    c.innerHTML = `<div class="flex items-center justify-between"><h3 class="text-sm font-black text-white">مصاريف ثابتة شهرية (${fmt(L.reduce((s, r) => s + Number(r.amount), 0))} ج)</h3><button onclick="gwRecurDlg()" class="bg-gold text-black font-black px-3 py-1.5 rounded-xl">+ ثابت</button></div>${L.map(r => `<div class="flex items-center justify-between bg-darkbg rounded-xl px-3 py-2"><span class="text-white">${esc(r.name)} <span class="text-gray-500">يوم ${r.day}</span></span><span class="flex items-center gap-3"><b class="text-gold">${fmt(r.amount)} ج</b><button onclick="gwRecurDel('${r.id}')" class="text-red-300">وقف</button></span></div>`).join('') || '<p class="text-gray-500">لا توجد مصروفات ثابتة بعد. أضف الإيجار والكهرباء والإنترنت مرة واحدة وستُسجَّل تلقائيًا كل شهر.</p>'}`;
}
// ---------- ربح بعد مرتبات وعمولات الفريق (بيستخدمه توزيع الأرباح) ----------
function gwPayrollCost(from, to) {
    const inR = x => x && String(x).slice(0, 10) >= from && String(x).slice(0, 10) <= to, invs = appState.invoices.filter(i => !i.deleted && inR(i.date));
    // عدد الشهور بالتقويم: كل شهر بنسبة الأيام اللي في الفترة من أيامه (شهر كامل = 1 بالظبط سواء 28 أو 30 أو 31 يوم)
    let months = 0; for (let d = new Date(from + 'T12:00:00'), end = new Date(to + 'T12:00:00'); d <= end; d.setDate(d.getDate() + 1)) months += 1 / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    months = Math.max(Math.round(months * 1e6) / 1e6, 0.001);
    let comm = 0, base = 0;
    (appState.barbers || []).forEach(b => { try { const r = calculateStaffPayroll(b, invs); comm += r.totalComm; } catch (e) { } if ((b.payType || '') === 'salary' || Number(b.baseSalary) > 0) base += Number(b.baseSalary || 0) * months; });
    const adj = (appState.payAdj || []).filter(a => inR(a.date)).reduce((t, a) => t + (a.kind === 'bonus' ? 1 : -1) * Number(a.amount), 0);
    const advs = (appState.finAdv || []).concat(appState.advances || []).filter(a => !a.inst && inR(a.date)).concat((appState.advRepay || []).filter(a => inR(a.date)), (appState.commWithdrawals || []).filter(a => inR(a.date))).reduce((t, a) => t + Number(a.amount), 0);
    return { comm: Math.round(comm), base: Math.round(base), advs, extra: Math.max(0, Math.round(comm + base + adj - advs)) };
}
// ---------- تنبيهات المالك (فوق ملخص اليوم) ----------
function gwAlerts() {
    const rep = byId('view-reports'); if (!rep || !currentUser) return; let b = byId('gw-alerts');
    const out = [];
    try { (appState.products || []).filter(p => !p.hidden && stockOf(p.id) <= Number(p.minStock || 0)).forEach(p => out.push(`🔻 ${esc(p.name)} قرب يخلص (باقي ${stockOf(p.id)})`)); } catch (e) { }
    try { if (typeof featOff === 'function' && featOff('bookings')) throw 0; const n = bkArr().filter(x => x.status === 'انتظار').length; if (n) out.push(`🆕 ${n} طلب حجز منتظر ردك`); } catch (e) { }
    try { const s = curShift && curShift(); if (s) { const st = shiftStats(s); if (st.expected < 0) out.push('⚠️ رصيد الدرج بالسالب، راجع المصروفات'); } } catch (e) { }
    const gone = (() => { const seen = new Map(); appState.invoices.filter(i => !i.deleted && i.clientPhone).forEach(i => { const o = seen.get(i.clientPhone); if (!o || i.date > o) seen.set(i.clientPhone, i.date); }); let n = 0; seen.forEach(d => { if (Date.now() - new Date(d + 'T12:00:00').getTime() > 45 * 864e5) n++; }); return n; })();
    if (gone) out.push(`💬 ${gone} عميل غايب +45 يوم <a href="#" onclick="switchTab('clients');gwSetMin(45);return false" class="text-gold underline">ابعتلهم رسالة</a>`);
    if (!out.length) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'gw-alerts'; b.className = gwCard; rep.insertBefore(b, rep.firstChild); }
    b.innerHTML = `<h3 class="text-sm font-black text-gold">تنبيهات</h3>${out.map(x => `<div class="bg-darkbg rounded-xl px-3 py-2 text-gray-200">${x}</div>`).join('')}`;
}
(function () {
    const ra = window.renderAll; if (typeof ra === 'function') window.renderAll = renderAll = function () { try { if (gwRecurRun()) saveState(); } catch (e) { } const r = ra.apply(this, arguments); try { gwAlerts(); gwClientPills(); } catch (e) { } return r; };
    const fr = window.finRefresh; if (typeof fr === 'function') window.finRefresh = finRefresh = function () { const r = fr.apply(this, arguments); try { gwFinCard(); } catch (e) { } return r; };
})();
