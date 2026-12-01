// الفروع: كل فرع صالون مستقل. التفعيل من صاحب البرنامج فقط (signups/<uid>/branches)، والمالك يختار يظهر اختيار الفرع في صفحة الحجز ولا لأ.
const brSrv = { uid: '', list: {}, ref: null };
function brList() { return Object.keys(brSrv.list || {}).filter(k => brSrv.list[k]).map(k => ({ sid: k, name: String(brSrv.list[k]) })); }
function brStart() {
    try {
        const uid = bpSid(); if (!uid || brSrv.uid === uid || typeof firebase === 'undefined' || !firebase.database) return;
        brSrv.uid = uid; brSrv.ref = firebase.database().ref('signups/' + uid + '/branches');
        brSrv.ref.on('value', s => { const v = s.val(); brSrv.list = v && typeof v === 'object' ? v : {}; try { renderBookingSettings(); bpSchedule(); } catch (e) { } }, () => { });
    } catch (e) { }
}
setInterval(() => { try { if (typeof currentUser !== 'undefined' && currentUser) brStart(); } catch (e) { } }, 4000);
function brMainName() { const c = bpCfg(); return (c.mainBranchName || '').trim() || ((appState.salonInfo && appState.salonInfo.name) ? appState.salonInfo.name + ' - الفرع الرئيسي' : 'الفرع الرئيسي'); }
(function () {
    const bb = window.bpBuild; if (typeof bb === 'function') window.bpBuild = bpBuild = function () {
        const r = bb.apply(this, arguments);
        try { const c = bpCfg(), l = brList(); if (c.branchPick && l.length && bpSid()) r.branches = [{ sid: bpSid(), name: brMainName() }].concat(l.map(x => ({ sid: x.sid, name: x.name }))); } catch (e) { }
        return r;
    };
    const r0 = window.renderBookingSettings; if (typeof r0 === 'function') window.renderBookingSettings = renderBookingSettings = function () {
        const out = r0.apply(this, arguments); const root = document.getElementById('bk-set-root'); if (!root || !root.firstElementChild || !currentUser?.permissions?.settings) return out;
        try {
            document.getElementById('br-card')?.remove();
            const c = bpCfg(), l = brList(), inp = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white';
            const body = l.length ? `<label class="flex items-center gap-2 text-white font-bold"><input type="checkbox" ${c.branchPick ? 'checked' : ''} onchange="bpSet('branchPick',this.checked);renderBookingSettings()" style="width:20px;height:20px;accent-color:#d4af37"> إظهار اختيار الفرع في صفحة الحجز</label>
<div><label class="block text-gray-400 mb-1">اسم الفرع الرئيسي (ده الافتراضي)</label><input value="${esc(c.mainBranchName || '')}" placeholder="${esc(brMainName())}" onchange="bpSet('mainBranchName',this.value.trim())" class="${inp}"></div>
<div class="text-gray-300">الفروع المفعّلة: ${l.map(x => `<span class="inline-block px-2 py-0.5 rounded-full border border-bordergold text-gold ml-1">${esc(x.name)}</span>`).join('')}</div>
<p class="text-gray-500 leading-relaxed">العميل بيشوف قايمة الفروع الأول والفرع الرئيسي هو المختار. بعد ما يختار فرع بيظهرله مصففين وخدمات ومواعيد الفرع ده. كل فرع بيستقبل حجوزاته في برنامجه.</p>` : `<p class="text-gray-400 leading-relaxed">نظام الفروع مش مفعّل على حسابك. لو عندك أكتر من فرع، كلمنا وهنفعّله لك وهنربط كل فرع بحسابه.</p>`;
            root.firstElementChild.insertAdjacentHTML('beforeend', `<div id="br-card" class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs"><h3 class="text-sm font-black text-white">🏢 الفروع</h3>${body}</div>`);
        } catch (e) { console.error(e); }
        return out;
    };
})();
