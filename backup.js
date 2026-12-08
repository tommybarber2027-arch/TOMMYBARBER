// ===================== حماية الداتا (المرحلة 1) =====================
// 1) كل فاتورة تُحفظ لوحدها في السحابة (invoices_s/<uid>/<id>) بالإضافة للملف الأساسي، حتى لا تضيع أي فاتورة إذا كُتب على الملف بالخطأ
// 2) نسخة كاملة يومية في السحابة (backups_s/<uid>/<تاريخ>) بنحتفظ بآخر 30
// 3) شاشة في الإعدادات: نسخ اليوم، استرجاع نسخة، استرجاع فواتير ناقصة، تنزيل نسخة على الجهاز
const BK_KEEP = 30;
let bkTimer = null, bkMap = null, bkBusy = false;
const bkUid = () => { try { return firebase.auth().currentUser.uid; } catch (e) { return null; } };
const bkOk = () => !!(db && cloudSynced && cloudOnline && bkUid() && !(cloudNode === CLOUD_NODE && typeof neverPulled === 'function' && neverPulled()) && (typeof salonPushOk !== 'function' || salonPushOk()));
const bkHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h + ':' + s.length; };
const bkDay = () => localISO(new Date(Date.now() - BIZ_SHIFT));
function bkClean(o) {   // بنشيل بس النصوص الضخمة جداً (صور كبيرة) عشان النسخة ماتتقلش
    return JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'string' && v.length > 150000) ? '' : v));
}
// ---- 1) مرآة الفواتير ----
function bkMirrorSoon() { clearTimeout(bkTimer); bkTimer = setTimeout(bkMirror, 3000); }
async function bkMirror() {
    if (bkBusy || !bkOk()) return; bkBusy = true;
    try {
        const uid = bkUid(), ref = db.ref('invoices_s/' + uid), invs = appState.invoices || [];
        if (!bkMap) { try { bkMap = JSON.parse(localStorage.getItem('tb_bk_map_' + uid) || '{}'); } catch (e) { bkMap = {}; } }
        const up = {}; let n = 0;
        invs.forEach(i => { if (i == null || i.id === undefined) return; const k = String(i.id), h = bkHash(JSON.stringify(i)); if (bkMap[k] !== h) { up[k] = JSON.parse(JSON.stringify(i)); n++; } });
        const keys = Object.keys(up);
        for (let i = 0; i < keys.length; i += 150) { const part = {}; keys.slice(i, i + 150).forEach(k => part[k] = up[k]); await ref.update(part); }
        keys.forEach(k => { bkMap[k] = bkHash(JSON.stringify(up[k])); });
        if (n) { try { localStorage.setItem('tb_bk_map_' + uid, JSON.stringify(bkMap)); } catch (e) { } }
        await db.ref('invoices_s_meta/' + uid).set({ count: invs.length, at: Date.now(), ver: APP_BUILD });
    } catch (e) { console.warn('mirror', e); } finally { bkBusy = false; }
}
// ---- 2) النسخة اليومية ----
async function bkSnapshot(label) {
    if (!bkOk()) return false;
    const uid = bkUid(), key = label || bkDay();
    try {
        if (!label || /^before-/.test(label)) { const ex = (await db.ref('backups_idx/' + uid + '/' + key).once('value')).val(); if (ex && ex.size > 1000) return true; }   // نسخة اليوم بتتحفظ مرة واحدة بس، ماتتكتبش فوق نسخة أقدم وأسلم
        const snap = bkClean(appState), size = JSON.stringify(snap).length;
        await db.ref('backups_s/' + uid + '/' + key).set(snap);
        await db.ref('backups_idx/' + uid + '/' + key).set({ at: Date.now(), size, inv: (appState.invoices || []).length, ver: APP_BUILD });
        const idx = (await db.ref('backups_idx/' + uid).once('value')).val() || {}, keys = Object.keys(idx).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
        for (const k of keys.slice(0, Math.max(0, keys.length - BK_KEEP))) { await db.ref('backups_s/' + uid + '/' + k).remove(); await db.ref('backups_idx/' + uid + '/' + k).remove(); }
        return true;
    } catch (e) { console.warn('snapshot', e); return false; }
}
// نسخة كل ساعة (لو في تعديلات): بتتحفظ باسم الساعة ومابتتكتبش فوق، بنحتفظ بآخر 48. دي شبكة الأمان لو أي حاجة بوّظت البيانات
async function bkHourly() {
    if (!bkOk() || !currentUser || isDirty()) return;
    const uid = bkUid(), d = new Date(), key = 'h-' + localISO(d) + '-' + String(d.getHours()).padStart(2, '0'), last = appState._ts || 0;
    try {
        if (localStorage.getItem('tb_bk_h_' + uid) === key + ':' + last) return;
        const ex = (await db.ref('backups_idx/' + uid + '/' + key).once('value')).val();
        if (!ex) { await bkSnapshot(key); const idx = (await db.ref('backups_idx/' + uid).once('value')).val() || {}, hs = Object.keys(idx).filter(k => /^h-/.test(k)).sort(); for (const k of hs.slice(0, Math.max(0, hs.length - 48))) { await db.ref('backups_s/' + uid + '/' + k).remove(); await db.ref('backups_idx/' + uid + '/' + k).remove(); } }
        localStorage.setItem('tb_bk_h_' + uid, key + ':' + last);
    } catch (e) { }
}
async function bkDaily() {
    if (!bkOk() || !currentUser) return; const uid = bkUid(), d = bkDay();
    try {
        if (localStorage.getItem('tb_bk_day_' + uid) === d) return;
        if (!localStorage.getItem('tb_bk_pre_' + uid)) { if (await bkSnapshot('before-' + d)) localStorage.setItem('tb_bk_pre_' + uid, d); }   // نسخة "قبل التحديث" مرة واحدة
        if (await bkSnapshot()) localStorage.setItem('tb_bk_day_' + uid, d);
    } catch (e) { }
}
// ---- 3) الشاشة ----
function bkDownload() {
    const blob = new Blob([JSON.stringify(appState)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'salon-backup-' + bkDay() + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
async function bkRender() {
    const host = byId('set-p-backup'); if (!host) return; let c = byId('bk-card');
    if (!c) { c = document.createElement('div'); c.id = 'bk-card'; c.className = 'bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs mt-3'; host.appendChild(c); }
    const I = 'px-3 py-2 rounded-xl border border-bordergold text-gray-200 font-bold text-xs';
    c.innerHTML = `<h3 class="text-sm font-black text-gold">🛡️ حماية الداتا على السحابة</h3><p class="text-gray-400 leading-relaxed">كل فاتورة بتتحفظ لوحدها، ونسخة كاملة كل يوم بنحتفظ بآخر ${BK_KEEP}. جاري التحميل...</p>`;
    if (!bkOk()) { c.innerHTML += '<p class="text-amber-300">لا يوجد اتصال بالسحابة حاليًا.</p>'; return; }
    try {
        const uid = bkUid(), idx = (await db.ref('backups_idx/' + uid).once('value')).val() || {}, meta = (await db.ref('invoices_s_meta/' + uid).once('value')).val();
        const keys = Object.keys(idx).sort().reverse();
        c.innerHTML = `<h3 class="text-sm font-black text-gold">🛡️ حماية الداتا على السحابة</h3>
        <p class="text-gray-400 leading-relaxed">كل فاتورة بتتحفظ لوحدها، ونسخة كاملة كل يوم (آخر ${BK_KEEP} يوم).</p>
        <div class="grid grid-cols-2 gap-2"><div class="bg-darkbg border border-bordergold/60 rounded-xl p-3"><div class="text-gray-400 text-[11px]">فواتير محفوظة منفردة</div><div class="text-white font-black text-lg">${meta ? meta.count : 0}</div></div><div class="bg-darkbg border border-bordergold/60 rounded-xl p-3"><div class="text-gray-400 text-[11px]">فواتير على الجهاز</div><div class="text-white font-black text-lg">${(appState.invoices || []).length}</div></div></div>
        <div class="flex flex-wrap gap-2"><button onclick="bkNow()" class="${I}">خد نسخة دلوقتي</button><button onclick="bkDownload()" class="${I}">نزّل نسخة على الجهاز</button><button onclick="bkMissing()" class="${I}">فواتير ناقصة؟</button></div>
        <div class="space-y-1.5">${keys.map(k => `<div class="flex items-center justify-between bg-darkbg border border-bordergold/40 rounded-xl px-3 py-2"><span class="text-gray-200">${k.startsWith('before') ? 'قبل التحديث ' + k.slice(7) : k}<span class="text-gray-500"> • ${idx[k].inv} فاتورة • ${Math.round(idx[k].size / 1024)} ك.ب</span></span><button onclick="bkRestore('${k}')" class="px-3 py-1 rounded-lg border border-red-800/60 text-red-300">استرجاع</button></div>`).join('') || '<p class="text-gray-500">لا توجد نسخ احتياطية بعد.</p>'}</div>`;
    } catch (e) { c.innerHTML += '<p class="text-red-300">تعذر قراءة النسخ (راجع قواعد Firebase).</p>'; }
}
async function bkNow() { showToast('جاري أخذ نسخة...'); const ok = await bkSnapshot(); showToast(ok ? 'تمت النسخة ✓' : 'تعذر أخذ النسخة', ok ? undefined : 'error'); bkMirror(); bkRender(); }
async function bkRestore(key) {
    const uid = bkUid(); if (!uid) return;
    askConfirm('هترجّع كل بيانات الصالون زي ما كانت في نسخة ' + key + '. أي حاجة اتسجلت بعدها هتتمسح من البرنامج (بنخد نسخة من الحالي الأول). تكمل؟', async () => {
        try {
            const b = (await db.ref('backups_s/' + uid + '/' + key).once('value')).val(); if (!b) return showToast('النسخة دي فاضية', 'error');
            await bkSnapshot('pre-restore-' + Date.now().toString(36));   // حماية: نسخة من الوضع الحالي قبل الاسترجاع (مش بتتحسب في الـ30)
            const keepPhotos = {}; ['shopPhoto'].forEach(k => { if (appState[k] && !b[k]) keepPhotos[k] = appState[k]; });
            const curUsers = JSON.parse(JSON.stringify(appState.users || [])); applyRemote(Object.assign({}, b, keepPhotos, curUsers.length ? { users: curUsers } : {}, { _ts: getBase() }));   // الاسترجاع مايلمسش حسابات الدخول وكلمات المرور الحالية
            saveState(); showToast('اتسترجعت نسخة ' + key + ' ✓'); bkRender();   // saveState بيختم وقت أحدث من السحابة ويرفع النسخة المسترجعة (كانت متعلّقة جوه التعليق ومش بتترفع)
        } catch (e) { showToast('فشل الاسترجاع', 'error'); }
    }, 'استرجع');
}
async function bkMissing() {   // فواتير موجودة في السحابة (المنفردة) وناقصة من الجهاز
    const uid = bkUid(); if (!uid) return;
    try {
        const all = (await db.ref('invoices_s/' + uid).once('value')).val() || {}, have = new Set((appState.invoices || []).map(i => String(i.id)));
        const miss = Object.keys(all).filter(k => !have.has(k)).map(k => all[k]);
        if (!miss.length) return showToast('لا توجد فواتير ناقصة ✓');
        const dts = miss.map(i => i.date).filter(Boolean).sort(), tot = miss.reduce((t, i) => t + Number(i.total || 0), 0);
        askConfirm(`لقينا ${miss.length} فاتورة في السحابة مش موجودة على الجهاز (من ${dts[0] || '?'} لـ ${dts[dts.length - 1] || '?'}، إجماليها ${fmt(tot)} ج). لو كنت أرشفتها أو مسحتها بقصد، ماترجّعهاش. ترجّعها؟`, () => {
            appState.invoices = (appState.invoices || []).concat(miss); appState.invoices.sort((a, b) => Number(a.id) - Number(b.id)); saveState(); renderAll(); showToast('اترجّعت ' + miss.length + ' فاتورة'); bkRender();
        }, 'رجّعها');
    } catch (e) { showToast('تعذر القراءة من السحابة', 'error'); }
}
// ---- ربط ----
(function () {
    const ss = window.saveState; window.saveState = saveState = function () { const r = ss.apply(this, arguments); try { if (!arguments[0]) bkMirrorSoon(); } catch (e) { } return r; };
    const sp = window.showSettingsPanel; if (typeof sp === 'function') window.showSettingsPanel = showSettingsPanel = function (id) { const r = sp.apply(this, arguments); if (id === 'backup') bkRender(); return r; };
    setInterval(() => { try { if (bkOk() && currentUser) { bkDaily(); bkHourly(); if (!bkMap) bkMirror(); } } catch (e) { } }, 60000);
    setTimeout(() => { try { bkDaily(); bkMirror(); } catch (e) { } }, 20000);
})();
