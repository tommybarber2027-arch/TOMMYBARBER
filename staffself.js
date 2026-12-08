// ===================== بوابة الموظف (staffportal.html) — الجزء الذي يعمل على جهاز صاحب الصالون =====================
// لكل موظف حساب دخول مستقل بالبريد الإلكتروني وكلمة المرور الخاصة به (عند التسجيل في apply.html)، وهو حساب منفصل تمامًا عن حساب الصالون
// ولا يُسجَّل عندنا كـ"صالون" على الإطلاق. بيانات حسابه (مستحقاته، حضوره وانصرافه) تُنشر في المسار staff_portal_s/<uid الصالون>/<id الموظف>
// بحيث يكتب فيه صاحب الصالون فقط، ويقرأه الموظف وحده (بمعرّف المستخدم الخاص به). طلبات الحضور/الانصراف/الغياب الذاتية تصل في
// نفس المسار (selfReq)، وصاحب الصالون هو من يؤكدها أو يرفضها من هنا قبل أن تُسجَّل فعليًا في appState.attendanceLog.
let spListening = false, spData = {}, spTimer = null, spLast = '';
function spUid() { return (typeof stUid === 'function') ? stUid() : null; }
function spListen() {
    if (!db || spListening) return; const uid = spUid(); if (!uid) return; spListening = true;
    db.ref('staff_portal_s/' + uid).on('value', snap => { spData = snap.val() || {}; try { spRenderPending(); } catch (e) { } }, () => { });
}
// ---------- تُستدعى عند اعتماد موظف جديد: تربط حساب دخوله (البريد الإلكتروني/كلمة المرور التي سجّل بها) بهذا الموظف، دون أن يُسجَّل كـ"صالون" على الإطلاق ----------
function spLinkEmployee(nb, employeeUid, specialty) {
    if (!nb || !nb.id || !employeeUid) return;
    const uid = spUid(); if (!uid || !db) return;
    nb.employeeUid = employeeUid; if (specialty) nb.specialty = specialty; saveState();
    db.ref('staff_portal_lookup_s/' + employeeUid).set({ salonUid: uid, barberId: nb.id }).catch(() => { });
    db.ref('staff_portal_s/' + uid + '/' + nb.id).update({ employeeUid: employeeUid, name: nb.name || '', specialty: specialty || '', updatedAt: Date.now() }).catch(() => { });
    try { if (typeof spSchedule === 'function') spSchedule(); } catch (e) { }
}
// ---------- نشر دوري لحساب كل موظف لديه بوابة: حضور اليوم + ملخص مستحقاته هذا الشهر. لا نستخدم set() حتى لا يُمحى أي طلب حضور/انصراف ذاتي (selfReq) لا يزال بانتظار التأكيد ----------
function spSchedule() { clearTimeout(spTimer); spTimer = setTimeout(() => spPublish(), 1500); }
function spPublish(force) {
    if (!db || !cloudSynced) return; const uid = spUid(); if (!uid) return;
    const staff = (appState.barbers || []).filter(b => b && b.employeeUid);
    if (!staff.length) return;
    const today = getTodayISO(), dayLog = (appState.attendanceLog || {})[today] || {};
    const invsToday = (appState.invoices || []).filter(i => !i.deleted && i.date === today);
    const curM = today.slice(0, 7), invsMonth = (typeof invoicesForMonth === 'function') ? invoicesForMonth(curM) : (appState.invoices || []).filter(i => !i.deleted && (i.date || '').startsWith(curM));
    const origMonth = payrollMonth;
    const built = {};
    try {
        payrollMonth = curM;
        staff.forEach(b => {
            const rec = dayLog[b.id] || null;
            let todayWorkedMin = 0;
            if (rec && rec.in) { const a = toMin(rec.in), bOut = rec.out ? toMin(rec.out) : toMin(nowHM()); if (a != null && bOut != null && bOut > a) todayWorkedMin = bOut - a; }
            let cMonth = { totalComm: 0, advancesTotal: 0, advancesOnly: 0, lateDedPosted: 0, netPayable: 0, presentDays: 0, absentDays: 0, absentWithNotice: 0, absentNoNotice: 0, lateDays: 0, chargeMinutes: 0, earlyMin: 0, baseSalary: 0, bonusTotal: 0, penaltyTotal: 0, absenceDeduction: 0 }, cToday = { totalComm: 0 };
            try { cMonth = calculateStaffPayroll(b, invsMonth); } catch (e) { }
            try { cToday = calculateStaffPayroll(b, invsToday); } catch (e) { }
            built[b.id] = {
                employeeUid: b.employeeUid, name: b.name || '', specialty: b.specialty || '', updatedAt: Date.now(),
                att: { date: today, st: rec ? rec.st : '', in: rec ? rec.in : '', out: rec ? rec.out : '' },
                pay: {
                    month: curM, payType: b.payType || 'commission', commPct: (b.payType === 'commission' || b.payType === 'both') ? (b.commissionPct || 0) : null,
                    todayComm: Math.round(cToday.totalComm || 0), todayWorkedMin: Math.round(todayWorkedMin),
                    baseSalary: Math.round(cMonth.baseSalary || 0), totalComm: Math.round(cMonth.totalComm || 0), commWithdrawn: Math.round(cMonth.commWithdrawn || 0), bonusTotal: Math.round(cMonth.bonusTotal || 0), penaltyTotal: Math.round(cMonth.penaltyTotal || 0),
                    presentDays: cMonth.presentDays || 0, absentWithNotice: cMonth.absentWithNotice || 0, absentNoNotice: cMonth.absentNoNotice || 0, absentDays: cMonth.absentDays || 0,
                    lateDays: cMonth.lateDays || 0, chargeMinutes: Math.round(cMonth.chargeMinutes || 0), earlyMin: Math.round(cMonth.earlyMin || 0),
                    absenceDeduction: Math.round(cMonth.absenceDeduction || 0), lateDeduction: Math.round(cMonth.lateDeduction || 0), earlyDeduction: Math.round(cMonth.earlyDeduction || 0), lateDedPosted: Math.round(cMonth.lateDedPosted || 0),
                    advancesOnly: Math.round(cMonth.advancesOnly || 0), advancesTotal: Math.round(cMonth.advancesTotal || 0), netPayable: Math.round(cMonth.netPayable || 0)
                }
            };
        });
    } finally { payrollMonth = origMonth; }
    const j = JSON.stringify(built); if (!force && j === spLast) return;
    const updates = {};
    Object.keys(built).forEach(bid => {
        updates['staff_portal_s/' + uid + '/' + bid + '/att'] = built[bid].att;
        updates['staff_portal_s/' + uid + '/' + bid + '/pay'] = built[bid].pay;
        updates['staff_portal_s/' + uid + '/' + bid + '/name'] = built[bid].name;
        updates['staff_portal_s/' + uid + '/' + bid + '/specialty'] = built[bid].specialty;
        updates['staff_portal_s/' + uid + '/' + bid + '/employeeUid'] = built[bid].employeeUid;
        updates['staff_portal_s/' + uid + '/' + bid + '/updatedAt'] = built[bid].updatedAt;
    });
    db.ref().update(updates).then(() => { spLast = j; }).catch(() => { });
}
// ---------- صندوق أعلى شاشة الحضور يعرض أي طلب حضور/انصراف/غياب ذاتي ما زال بانتظار تأكيدك ----------
function spPendingList() {
    return (appState.barbers || []).filter(b => b && b.employeeUid && spData[b.id] && spData[b.id].selfReq).map(b => ({ b: b, req: spData[b.id].selfReq }));
}
function spKindLabel(k) { return k === 'in' ? 'حضور' : k === 'out' ? 'انصراف' : 'غياب'; }
function spRenderPending() {
    const root = document.getElementById('view-attendance'); if (!root) return;
    if (!currentUser || !currentUser.permissions || !currentUser.permissions.attendance) return;
    const list = spPendingList();
    let box = document.getElementById('sp-pending-root');
    if (!list.length) { if (box) box.remove(); return; }
    const html = `<div class="bg-panelbg border border-amber-700/50 rounded-2xl p-4 space-y-2 text-xs mb-3">
        <h3 class="text-sm font-black text-amber-300">طلبات حضور/انصراف من الموظفين (${list.length})</h3>
        ${list.map(({ b, req }) => `<div class="bg-darkbg border border-bordergold rounded-xl p-3 flex items-center justify-between gap-2">
            <div><b class="text-white text-sm">${esc(b.name)}</b><div class="text-gray-400">طلب تسجيل ${spKindLabel(req.kind)} في الساعة ${new Date(Number(req.at) || Date.now()).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}</div></div>
            <div class="flex gap-2 shrink-0"><button onclick="spConfirm('${b.id}')" class="px-3 py-1.5 rounded-xl bg-gold text-black font-black">تأكيد</button><button onclick="spReject('${b.id}')" class="px-3 py-1.5 rounded-xl border border-red-800/60 text-red-300 font-bold">رفض</button></div>
        </div>`).join('')}
    </div>`;
    if (!box) { box = document.createElement('div'); box.id = 'sp-pending-root'; root.insertBefore(box, root.firstChild); }
    box.innerHTML = html;
}
function spReqRemove(bid) { const uid = spUid(); if (uid && db) db.ref('staff_portal_s/' + uid + '/' + bid + '/selfReq').remove().catch(() => { }); }
function spConfirm(bid) {
    const req = (spData[bid] || {}).selfReq; const b = (appState.barbers || []).find(x => x.id === bid); if (!req || !b) return;
    const savedDay = attDay; attDay = getTodayISO();
    const d = new Date(Number(req.at) || Date.now()), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    try {
        if (req.kind === 'in') { attMark(b.id, 'present'); attSet(b.id, 'in', hm); }
        else if (req.kind === 'out') { attSet(b.id, 'out', hm); }
        else if (req.kind === 'absent') { attMark(b.id, 'absent'); }
    } finally { attDay = savedDay; }
    spReqRemove(bid);
    try { logAudit('تأكيد ' + spKindLabel(req.kind) + ' ذاتي للموظف: ' + (b.name || '')); } catch (e) { }
    showToast('تم تأكيد ' + spKindLabel(req.kind) + ' للموظف ' + (b.name || ''));
}
function spReject(bid) {
    const req = (spData[bid] || {}).selfReq; const b = (appState.barbers || []).find(x => x.id === bid); if (!req) return;
    spReqRemove(bid);
    try { logAudit('رفض طلب ' + spKindLabel(req.kind) + ' ذاتي للموظف: ' + (b ? b.name : '')); } catch (e) { }
    showToast('تم رفض الطلب');
}
(function () {
    const r = window.renderAttendance; if (typeof r !== 'function') return;
    window.renderAttendance = renderAttendance = function () { const out = r.apply(this, arguments); try { spRenderPending(); } catch (e) { } return out; };
})();
