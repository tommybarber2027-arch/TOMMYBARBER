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
<p class="text-gray-500 leading-relaxed">العميل بيشوف قايمة الفروع الأول والفرع الرئيسي هو المختار. بعد ما يختار فرع بيظهرله حلاقين وخدمات ومواعيد الفرع ده. كل فرع بيستقبل حجوزاته في برنامجه.</p>` : `<p class="text-gray-400 leading-relaxed">نظام الفروع مش مفعّل على حسابك. لو عندك أكتر من فرع، كلمنا وهنفعّله لك وهنربط كل فرع بحسابه.</p>`;
            root.firstElementChild.insertAdjacentHTML('beforeend', `<div id="br-card" class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs"><h3 class="text-sm font-black text-white">🏢 الفروع</h3>${body}</div>`);
        } catch (e) { console.error(e); }
        return out;
    };
})();

// ===== من داخل البرنامج (حساب صاحب البرنامج بس): ربط الصالونات المسجّلة كفروع =====
function brAct(uid, buid, days) { suActivate(buid, days); setTimeout(() => { document.getElementById('ask-box')?.remove(); brAdminDlg(uid); }, 700); }
function brAdminDlg(uid) {
    const db = firebase.database();
    db.ref('signups').once('value').then(s => {
        const o = s.val() || {}, me = o[uid] || {}, cur = me.branches || {};
        const taken = {}; Object.keys(o).forEach(m => Object.keys(o[m].branches || {}).forEach(b => { taken[b] = 1; })); const others = Object.keys(o).filter(k => k !== uid && !cur[k] && !taken[k] && !Object.keys(o[k].branches || {}).length).map(k => ({ k, n: o[k].name || k, w: o[k].owner || '', st: suState(o[k]).t }));
        const bt = 'px-2 py-0.5 rounded-lg border border-bordergold bg-darkbg text-gray-200 font-bold';
        const curRows = Object.keys(cur).map(k => { const st = suState(o[k] || {}); return `<div class="border-t border-bordergold/40 pt-2 space-y-1.5"><div class="flex items-center justify-between gap-2"><span class="text-white font-bold">${esc(String(cur[k]))} <span class="text-gray-500 text-[10px]">(${esc((o[k] || {}).name || k)})</span></span><span><button type="button" data-rm="${esc(k)}" class="text-gray-300 px-2">فك الربط</button><button type="button" class="text-red-400 px-2" onclick="document.getElementById('ask-box')?.remove();brDelDlg('${esc(k)}')">🗑 حذف</button></span></div><div class="flex flex-wrap items-center gap-1.5"><b class="${st.c}">${st.t}</b><button type="button" class="${bt}" onclick="brAct('${uid}','${k}',7)">أسبوع</button><button type="button" class="${bt}" onclick="brAct('${uid}','${k}',30)">شهر</button><button type="button" class="${bt}" onclick="brAct('${uid}','${k}',-1)">دائم</button><button type="button" class="${bt}" onclick="brAct('${uid}','${k}',0)">إيقاف</button></div></div>`; }).join('') || '<p class="text-gray-500">مفيش فروع مربوطة لسه.</p>';
        askBox('🏢 فروع ' + esc(me.name || ''), `<div class="space-y-2 text-xs">${curRows}<div class="border-t border-bordergold pt-3 space-y-2"><label class="block text-gray-400">أضف فرع جديد لـ ${esc(me.name || 'الصالون ده')} (صالونات مسجّلة لسه مش تابعة لحد)</label><select id="br-pick" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white"><option value="">— اختار الصالون —</option>${others.map(x => `<option value="${esc(x.k)}">${esc(x.n)}${x.w ? ' - ' + esc(x.w) : ''} (${esc(x.st)})</option>`).join('')}</select><input id="br-nm" placeholder="اسم الفرع (مثلاً: فرع المنصورة)" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white"></div></div>`, d => {
            const k = d.querySelector('#br-pick').value, n = d.querySelector('#br-nm').value.trim();
            if (!k || !n) { showToast('اختار الصالون واكتب اسم الفرع', 'error'); return false; }
            db.ref('signups/' + uid + '/branches/' + k).set(n).then(() => { showToast('تم ربط الفرع'); setTimeout(() => brAdminDlg(uid), 300); }).catch(() => showToast('مش قادر أسجّل. انشر القواعد الجديدة الأول', 'error'));
        }, 'ربط');
        document.querySelectorAll('#ask-box [data-rm]').forEach(b => b.onclick = () => { db.ref('signups/' + uid + '/branches/' + b.dataset.rm).remove().then(() => { showToast('تم حذف الفرع'); document.getElementById('ask-box')?.remove(); brAdminDlg(uid); }); });
    }).catch(() => showToast('مش قادر أقرا القايمة', 'error'));
}
(function () {
    const sr = window.suRenderList; if (typeof sr === 'function') window.suRenderList = suRenderList = function () {
        const r = sr.apply(this, arguments);
        const add = () => { const el = document.getElementById('set-signups-card'); if (!el) return; el.querySelectorAll('button[onclick^="suActivate"]').forEach(b => { const uid = (b.getAttribute('onclick').match(/'([^']+)'/) || [])[1], box = b.parentElement; if (uid && box && !box.querySelector('.br-b')) box.insertAdjacentHTML('beforeend', `<button class="br-b px-2.5 py-1 rounded-lg border border-gold text-gold font-bold" onclick="brAdminDlg('${uid}')">🏢 فروع</button>`); }); };
        [600, 1500, 3000].forEach(t => setTimeout(add, t));
        firebase.database().ref('signups').once('value').then(s => {
            const o = s.val() || {}, par = {}; Object.keys(o).forEach(m => Object.keys(o[m].branches || {}).forEach(b => { (par[b] = par[b] || []).push(o[m].name || m); }));
            const tag = () => { const el = document.getElementById('set-signups-card'); if (!el) return; let hid = 0; el.querySelectorAll('button[onclick^="brAdminDlg"]').forEach(btn => { const uid = (btn.getAttribute('onclick').match(/'([^']+)'/) || [])[1], n = Object.keys((o[uid] || {}).branches || {}).length, row = btn.closest('div.border-t'); if (par[uid] && row) { row.style.display = 'none'; hid++; return; } btn.textContent = '🏢 فروع' + (n ? ' (' + n + ')' : ''); }); const h = el.querySelector('h3'); if (h && hid) h.textContent = 'الصالونات المسجّلة (' + (Object.keys(o).length - hid) + ') • ' + hid + ' فرع مخفي جوه الفروع'; };
            [900, 1800, 3200].forEach(t => setTimeout(tag, t));
        }).catch(() => { });
        return r;
    };
})();

// ===== قسم "الصالونات والفروع" لوحده + حذف صالون/فرع =====
function brDelDlg(uid) {
    const db = firebase.database();
    db.ref('signups').once('value').then(s => {
        const o = s.val() || {}, me = o[uid] || {}, kids = Object.keys(me.branches || {}).filter(k => o[k]);
        try { if (firebase.auth().currentUser && firebase.auth().currentUser.uid === uid) { showToast('ده حسابك أنت، مينفعش يتحذف من هنا', 'error'); return; } } catch (e) { }
        askBox('🗑 حذف ' + esc(me.name || ''), `<div class="space-y-3 text-xs"><p class="text-red-300 leading-relaxed">هيتمسح الصالون ده نهائيًا: بياناته وفواتيره وحجوزاته وصفحة حجزه، وبيتشال من قايمة الصالونات. مفيش رجوع.</p>${kids.length ? `<label class="flex items-center gap-2 text-white font-bold"><input type="checkbox" id="brd-kids" style="width:18px;height:18px;accent-color:#d4af37"> احذف فروعه (${kids.length}) كمان</label><p class="text-gray-500">لو ما علّمتش، الفروع بتفضل صالونات مستقلة.</p>` : ''}<p class="text-gray-400">اكتب <b class="text-gold">حذف</b> للتأكيد:</p><input id="brd-ok" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white"></div>`, d => {
            if (d.querySelector('#brd-ok').value.trim() !== 'حذف') { showToast('اكتب كلمة حذف للتأكيد', 'error'); return false; }
            const all = [uid].concat(d.querySelector('#brd-kids') && d.querySelector('#brd-kids').checked ? kids : []), up = {};
            all.forEach(u => { ['signups/', 'salons/', 'booking_public_s/', 'booking_requests_s/', 'barber_ratings_s/'].forEach(p => { up[p + u] = null; }); Object.keys(o).forEach(m => { if (o[m].branches && o[m].branches[u] && !all.includes(m)) up['signups/' + m + '/branches/' + u] = null; }); });
            db.ref().update(up).then(() => { showToast('تم الحذف'); suRenderList(); }).catch(() => showToast('مش قادر أحذف. انشر ملف القواعد الجديد الأول', 'error'));
        }, 'حذف نهائي');
    }).catch(() => showToast('مش قادر أقرا القايمة', 'error'));
}
(function () {
    const sp = window.showSettingsPanel; if (typeof sp === 'function') window.showSettingsPanel = showSettingsPanel = function (id) { const r = sp.apply(this, arguments); if (id === 'salons') { try { suRenderList(); } catch (e) { } } return r; };
    const ic = window.suInitCard; if (typeof ic === 'function') window.suInitCard = suInitCard = function () {
        const r = ic.apply(this, arguments);
        try { const show = isMaster(currentUser) && cloudNode === CLOUD_NODE && !!cloudAuthed, pill = document.getElementById('sp-salons'); if (pill) pill.style.setProperty('display', show ? '' : 'none', show ? '' : 'important'); const card = document.getElementById('set-signups-card'); if (card && show) card.classList.remove('hidden'); } catch (e) { }
        return r;
    };
    const sr = window.suRenderList; if (typeof sr === 'function') window.suRenderList = suRenderList = function () {
        const r = sr.apply(this, arguments);
        const add = () => { const el = document.getElementById('set-signups-card'); if (!el) return; el.querySelectorAll('button.br-b').forEach(b => { const box = b.parentElement, uid = (b.getAttribute('onclick').match(/'([^']+)'/) || [])[1]; if (uid && !box.querySelector('.br-d')) box.insertAdjacentHTML('beforeend', `<button class="br-d px-2.5 py-1 rounded-lg border border-red-500/60 text-red-400 font-bold" onclick="brDelDlg('${uid}')">🗑 حذف</button>`); }); };
        [800, 1700, 3200].forEach(t => setTimeout(add, t)); return r;
    };
})();
