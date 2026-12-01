// ===== تسجيل صالون جديد: حساب منفصل وبيانات منفصلة لكل صالون =====
// الصالون بيتسجّل باسمه + باسورد. من ورا الستارة بنحوّل الاسم لهوية داخلية في Firebase Authentication
// وبياناته بتتحفظ في مسار salons/<uid> والقواعد بتمنع أي صالون يقرا أو يكتب في بيانات غيره.
const SU_COUNTRIES = [['مصر', '20'], ['السعودية', '966'], ['الإمارات', '971'], ['الكويت', '965'], ['قطر', '974'], ['البحرين', '973'], ['عُمان', '968'], ['الأردن', '962'], ['لبنان', '961'], ['العراق', '964'], ['ليبيا', '218'], ['السودان', '249'], ['الجزائر', '213'], ['المغرب', '212'], ['تونس', '216'], ['دولة أخرى', '']];
const SU_EG = ['القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'القليوبية', 'كفر الشيخ', 'الغربية', 'المنوفية', 'البحيرة', 'الإسماعيلية', 'بورسعيد', 'السويس', 'دمياط', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'الوادي الجديد', 'مطروح', 'شمال سيناء', 'جنوب سيناء'];
const SU_TRIAL_DAYS = 3;   // تجربة مجانية بعد التسجيل، وبعدها البرنامج بيقف لحد ما صاحب البرنامج يفعّله (القواعد بتمنع أكتر من 3 أيام)

function suCityControl(country) {
    const cls = 'fx-in';
    return country === 'مصر'
        ? `<select id="su-city" class="${cls}">${SU_EG.map(g => `<option>${g}</option>`).join('')}</select>`
        : `<input id="su-city" autocomplete="off" placeholder="المدينة" class="${cls}">`;
}
function suCountryChanged() {
    const c = document.getElementById('su-country').value, row = SU_COUNTRIES.find(x => x[0] === c) || ['', ''];
    const w = document.getElementById('su-city-wrap'); if (w) w.innerHTML = suCityControl(c);
    const d = document.getElementById('su-dial'); if (d) d.textContent = row[1] ? '+' + row[1] : '+';
}
function signupHtml(msg) {
    const inp = 'fx-in';
    return `<div class="fx-card text-center">
        <svg class="app-logo fx-logo"><use href="#logo"/></svg><div class="fx-brand">${esc(APP_BRAND)}</div>
        <h2 class="fx-h"><span class="fx-shim">تسجيل حساب جديد</span></h2>
        <p id="su-msg" class="text-red-400 text-xs font-bold">${esc(msg || '')}</p>
        <select id="su-country" onchange="suCountryChanged()" class="${inp}">${SU_COUNTRIES.map(c => `<option>${c[0]}</option>`).join('')}</select>
        <div id="su-city-wrap">${suCityControl('مصر')}</div>
        <div class="flex gap-2" dir="ltr"><span id="su-dial" class="fx-in" style="width:auto;flex:none;color:var(--color-gold);font-weight:900">+20</span><input id="su-wa" type="tel" inputmode="numeric" autocomplete="off" placeholder="رقم الواتساب" class="${inp}" style="text-align:left"></div>
        <input id="su-owner" autocomplete="name" maxlength="40" placeholder="اسمك" class="${inp}">
        <input id="su-name" autocomplete="off" maxlength="40" placeholder="اسم الصالون" class="${inp}">
        <input id="su-email" type="email" inputmode="email" autocomplete="email" dir="ltr" maxlength="80" placeholder="الإيميل (هو اسم المستخدم بتاعك للدخول)" class="${inp}">
        <input id="su-pw" type="password" autocomplete="new-password" dir="ltr" placeholder="كلمة المرور (6 على الأقل)" class="${inp}">
        <input id="su-pw2" type="password" autocomplete="new-password" dir="ltr" placeholder="أكّد كلمة المرور" class="${inp}">
        <button type="button" id="su-go" onclick="suSubmit()" class="fx-btn">تسجيل الحساب</button>
        <button type="button" onclick="gateRender('form')" class="fx-link">رجوع</button>
    </div>`;
}
function suMakeState(info, pw) {
    const st = JSON.parse(JSON.stringify(defaultState)), adm = st.users.find(u => u.id === 'u-admin');
    delete adm.password; delete adm.pin; adm.username = 'admin'; adm.displayName = 'المدير'; adm.roleTitle = 'مدير';
    st.users = [adm]; setUserPass(adm, pw); adm.mustChange = false;      // بعد التسجيل بيدخل مباشرة. الاسترجاع بالإيميل
    st.salonInfo = { name: info.name, sub: 'صالون رجالي', address: '', phone: info.wa, paymentNumbers: '', country: info.country, city: info.city, owner: info.owner, ownerEmail: info.email };
    st.barbers = []; st.clients = []; st.advances = []; st.invoices = []; st.attendanceRecords = {}; st.auditLogs = [];
    st.salonMeta = { createdAt: info.at };
    st.features = { partners: false }; st.authVersion = 3; st.permsV2 = true; st._ts = info.at; st.appVer = APP_BUILD;
    return st;
}
let suBusy = false;
async function suSubmit() {
    if (suBusy) return;
    const v = id => (document.getElementById(id).value || '').trim();
    const country = v('su-country'), city = v('su-city'), owner = v('su-owner').replace(/\s+/g, ' '), email = v('su-email').toLowerCase(), name = v('su-name').replace(/\s+/g, ' '), pw = document.getElementById('su-pw').value, pw2 = document.getElementById('su-pw2').value;
    const dial = (SU_COUNTRIES.find(x => x[0] === country) || ['', ''])[1];
    let wa = v('su-wa').replace(/[^0-9]/g, ''); if (wa.startsWith('00')) wa = wa.slice(2); if (dial && wa.startsWith(dial)) wa = wa.slice(dial.length); wa = wa.replace(/^0+/, '');
    const bad = m => { const p = document.getElementById('su-msg'); if (p) p.textContent = m; };
    if (owner.length < 2) return bad('اكتب اسمك');
    if (name.length < 2) return bad('اكتب اسم الصالون');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return bad('اكتب إيميل صحيح');
    if (!city) return bad('اكتب المدينة');
    if (wa.length < 7 || wa.length > 13) return bad('رقم الواتساب مش مظبوط');
    if (pw.length < 6) return bad('كلمة المرور لازم تكون 6 حروف أو أرقام على الأقل');
    if (pw !== pw2) return bad('كلمتين المرور مش متطابقتين');
    if (typeof firebase === 'undefined' || !firebase.auth || !firebase.database) return bad('مفيش اتصال بالنت دلوقتي. جرّب بعد ثواني');
    suBusy = true; const go = document.getElementById('su-go'); if (go) { go.disabled = true; go.textContent = 'لحظات...'; }
    const fail = m => { suBusy = false; if (go) { go.disabled = false; go.textContent = 'ابدأ الآن'; } bad(m); };
    let cred = null;
    try {
        if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
        cred = await firebase.auth().createUserWithEmailAndPassword(email, pw);
        try { cred.user.sendEmailVerification(); } catch (x) { }
    } catch (e) {
        const c = (e && e.code) || '';
        return fail(/email-already-in-use/.test(c) ? 'الإيميل ده مسجّل قبل كده. ارجع واكتبه في شاشة الدخول' : /invalid-email/.test(c) ? 'الإيميل مش صحيح' : /weak-password/.test(c) ? 'كلمة المرور ضعيفة، اختار غيرها' : /network/.test(c) ? 'مفيش اتصال بالنت' : 'تعذر إنشاء الصالون. جرّب تاني بعد شوية');
    }
    const at = Date.now(), uid = cred.user.uid, wa2 = (dial ? '+' + dial : '') + wa;
    try {
        const st = suMakeState({ name, owner, email, country, city, wa: wa2, at }, pw), d = firebase.database();
        await d.ref('salons/' + uid).set(st);
        await d.ref('signups/' + uid).set({ name, owner, email, country, city, wa: wa2, createdAt: at, trialEnds: at + SU_TRIAL_DAYS * 864e5 });   // لازم يتسجل، وإلا ماتعرفش الصالون وماتفعّلوش
    } catch (e) {
        try { await cred.user.delete(); } catch (x) { }       // مانسيبش حساب من غير بيانات، عشان الاسم يفضل متاح
        return fail('تعذر حفظ بيانات الصالون. جرّب تاني');
    }
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(LS_DIRTY); localStorage.removeItem(LS_BASE); localStorage.setItem('tb_sync_email', email); localStorage.removeItem('tb_sync_pass'); localStorage.setItem('tb_last_user', 'admin'); localStorage.setItem('tb_autologin', String(Date.now())); } catch (e) { }
    gateRender('check'); setTimeout(() => location.reload(), 200);
}
// قايمة الصالونات المسجّلة: بتظهر لصاحب البرنامج بس. من هنا بتفعّل كل صالون (التفعيل بيتسجل في السيرفر)
const SU_PERM = 4102444800000;   // سنة 2100 = دائم
const SU_FOREVER = 4e12;
function suState(r) { const a = r.activeUntil, u = Number(a || 0), tr = Number(r.trialEnds || 0); if (a == null || a === '') { if (tr > Date.now()) return { t: 'تجربة مجانية: باقي ' + Math.ceil((tr - Date.now()) / 864e5) + ' يوم', c: 'text-sky-300' }; return { t: tr ? 'التجربة خلصت: مستني التفعيل' : 'مستني التفعيل', c: 'text-amber-300' }; } if (u <= 1) return { t: 'موقوف', c: 'text-red-300' }; if (u >= SU_FOREVER) return { t: 'مفعّل دائم', c: 'text-emerald-300' }; const d = Math.ceil((u - Date.now()) / 864e5); return d > 0 ? { t: 'مفعّل: باقي ' + d + ' يوم', c: 'text-emerald-300' } : { t: 'انتهى الاشتراك', c: 'text-red-300' }; }
// التفعيل بيزوّد على المدة الحالية لو لسه شغّالة (تجديد). إيقاف = activeUntil=1 (منتهي) عشان يقفل التجربة المجانية كمان
function suActivate(uid, days) {
    days = Number(days); if (!isFinite(days)) return showToast('اكتب عدد أيام صحيح', 'error');
    const ref = firebase.database().ref('signups/' + uid + '/activeUntil');
    ref.once('value').then(sn => {
        const cur = Number(sn.val() || 0), base = Math.max(Date.now(), cur >= SU_FOREVER ? 0 : cur);
        const u = days === 0 ? 1 : days < 0 ? SU_PERM : base + days * 864e5;
        return ref.set(u).then(() => { showToast(days === 0 ? 'تم الإيقاف' : days < 0 ? 'تم التفعيل الدائم' : 'تم التفعيل ' + days + ' يوم'); suRenderList(); });
    }).catch(() => showToast('مش قادر أسجّل التفعيل. اتأكد من نشر القواعد الجديدة', 'error'));
}
function suActivateN(uid) { const i = document.getElementById('su-days-' + uid), n = Math.round(Number(i && i.value)); if (!(n >= 1 && n <= 3650)) return showToast('اكتب عدد أيام من 1 لـ 3650', 'error'); suActivate(uid, n); }
// حذف صالون نهائيًا (بياناته وفواتيره وصفحة حجزه). لازم تكتب كلمة حذف للتأكيد، ومفيش حذف لحسابك أنت
function suDelete(uid) {
    let me = null; try { me = firebase.auth().currentUser; } catch (e) { }
    if (!me || !isMaster(currentUser) || cloudNode !== CLOUD_NODE) return showToast('الحذف لصاحب البرنامج بس', 'error');
    if (uid === me.uid) return showToast('مينفعش تحذف حسابك أنت', 'error');
    const db = firebase.database();
    db.ref('signups/' + uid).once('value').then(sn => {
        const r = sn.val() || {}, nm = esc(r.name || uid);
        const o = document.createElement('div'); o.id = 'su-del'; o.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:16px';
        o.innerHTML = '<div style="background:#15130f;border:1px solid #7f1d1d;border-radius:20px;max-width:360px;width:100%;padding:20px;direction:rtl;text-align:center;color:#e5e7eb"><div style="color:#f87171;font-weight:900;font-size:16px;margin-bottom:8px">🗑 حذف صالون ' + nm + '</div><p style="font-size:12px;line-height:1.9;color:#fca5a5">هيتمسح الصالون نهائيًا: بياناته وفواتيره وحجوزاته وصفحة حجزه، وبيتشال من القايمة. مفيش رجوع.</p><p style="font-size:12px;margin:10px 0 4px">اكتب <b style="color:#e8c766">حذف</b> للتأكيد</p><input id="su-del-in" style="width:100%;padding:8px;border-radius:10px;background:#0b0a08;border:1px solid #6b5420;color:#fff;text-align:center"><div style="display:flex;gap:8px;margin-top:14px"><button id="su-del-ok" style="flex:1;padding:9px;border-radius:12px;background:#b91c1c;color:#fff;font-weight:900">حذف نهائي</button><button id="su-del-x" style="flex:1;padding:9px;border-radius:12px;border:1px solid #6b5420;color:#e5e7eb;font-weight:900">إلغاء</button></div></div>';
        document.body.appendChild(o);
        o.querySelector('#su-del-x').onclick = () => o.remove();
        o.querySelector('#su-del-ok').onclick = () => {
            if (o.querySelector('#su-del-in').value.trim() !== 'حذف') return showToast('اكتب كلمة حذف', 'error');
            const up = {}; ['signups/', 'salons/', 'booking_public_s/', 'booking_requests_s/', 'barber_ratings_s/'].forEach(p => { up[p + uid] = null; });
            db.ref().update(up).then(() => { o.remove(); showToast('تم حذف الصالون'); suRenderList(); }).catch(() => showToast('فشل الحذف. اتأكد من صلاحيات القواعد', 'error'));
        };
    }).catch(() => showToast('مش قادر أقرا بيانات الصالون', 'error'));
}
function suRenderList() {
    const el = document.getElementById('set-signups-card'); if (!el) return;
    const show = isMaster(currentUser) && cloudNode === CLOUD_NODE && !!cloudAuthed;
    el.classList.toggle('hidden', !show); if (!show) return; el.dataset.loaded = '1';
    el.innerHTML = '<h3 class="text-sm font-black text-gold">الصالونات المسجّلة</h3><p class="text-gray-400">جاري التحميل...</p>';
    firebase.database().ref('signups').once('value').then(s => {
        const o = s.val() || {}, rows = Object.keys(o).map(k => Object.assign({ uid: k }, o[k])).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        const gov = {}; rows.forEach(r => { const k = r.city || r.country || '؟'; gov[k] = (gov[k] || 0) + 1; });
        const btn = 'px-2.5 py-1 rounded-lg border border-bordergold bg-darkbg text-gray-200 font-bold';
        el.innerHTML = `<h3 class="text-sm font-black text-gold">الصالونات المسجّلة (${rows.length})</h3>` + (rows.length ? `<div class="flex flex-wrap gap-1.5">${Object.keys(gov).map(k => `<span class="px-2 py-0.5 rounded-full bg-darkbg border border-bordergold text-gray-300">${esc(k)} ${gov[k]}</span>`).join('')}</div>` + rows.map(r => {
            const d = new Date(r.createdAt || 0), st = suState(r);
            return `<div class="border-t border-bordergold/40 pt-2 space-y-1.5"><div class="flex items-start justify-between gap-2"><div><b class="text-white">${esc(r.name)}</b> <span class="text-gray-400">- ${esc(r.owner || '')}</span><div class="text-gray-400">${esc(r.country)} - ${esc(r.city)} • ${d.toLocaleDateString('en-GB')}</div><div dir="ltr" class="text-gray-300 text-left">${esc(r.email || '')}</div></div><a href="https://wa.me/${String(r.wa || '').replace(/[^0-9]/g, '')}" target="_blank" rel="noopener" dir="ltr" class="text-[#25D366] font-bold shrink-0">${esc(r.wa)}</a></div>
            <div class="flex flex-wrap items-center gap-1.5"><b class="${st.c}">${st.t}</b><input id="su-days-${r.uid}" type="number" min="1" max="3650" inputmode="numeric" placeholder="أيام" class="w-16 bg-darkbg border border-bordergold rounded-lg px-2 py-1 text-white text-center"><button class="${btn} text-gold" onclick="suActivateN('${r.uid}')">فعّل</button><button class="${btn}" onclick="suActivate('${r.uid}',4)">4 أيام</button><button class="${btn}" onclick="suActivate('${r.uid}',7)">أسبوع</button><button class="${btn}" onclick="suActivate('${r.uid}',10)">10 أيام</button><button class="${btn}" onclick="suActivate('${r.uid}',30)">شهر</button><button class="${btn}" onclick="suActivate('${r.uid}',60)">شهرين</button><button class="${btn}" onclick="suActivate('${r.uid}',365)">سنة</button><button class="${btn}" onclick="suActivate('${r.uid}',-1)">دائم</button><button class="${btn} text-red-300" onclick="suActivate('${r.uid}',0)">إيقاف</button><button class="${btn} text-red-300" style="margin-right:auto" onclick="suDelete('${r.uid}')">🗑 حذف</button></div></div>`;
        }).join('') : '<p class="text-gray-500">لسه مفيش صالونات اتسجلت.</p>');
    }).catch(() => { el.innerHTML = '<h3 class="text-sm font-black text-gold">الصالونات المسجّلة</h3><p class="text-gray-500">مش قادر أقرا القايمة. اتأكد من نشر القواعد الجديدة.</p>'; });
}
function suInitCard() {
    const el = document.getElementById('set-signups-card'); if (!el) return;
    const show = isMaster(currentUser) && cloudNode === CLOUD_NODE && !!cloudAuthed;
    const pill = document.getElementById('set-pill-salons'); if (pill) pill.classList.toggle('hidden', !show);
    el.classList.toggle('hidden', !show); if (!show) return;
    if (!el.dataset.loaded) el.innerHTML = '<h3 class="text-sm font-black text-gold">الصالونات المسجّلة</h3><p class="text-gray-400">العملاء اللي سجّلوا بأنفسهم في البرنامج.</p><button type="button" onclick="suRenderList()" class="w-full bg-darkbg border border-bordergold text-gray-300 font-bold py-2.5 rounded-xl">عرض القايمة</button>';
}

// بعد التسجيل: دخول تلقائي أول ما بيانات الصالون توصل من السحابة
function suAutoLogin() {
    let t = 0; try { t = +localStorage.getItem('tb_autologin') || 0; } catch (e) { }
    if (!t || Date.now() - t > 120000) { try { localStorage.removeItem('tb_autologin'); } catch (e) { } return; }
    let n = 0;
    const iv = setInterval(() => {
        n++;
        const u = !gateOn && cloudSynced && (appState.users || []).find(x => x.username === 'admin' && x.passHash);
        if (u) { clearInterval(iv); try { localStorage.removeItem('tb_autologin'); } catch (e) { } if (!currentUser) completeLogin(u); }
        else if (n > 60) { clearInterval(iv); try { localStorage.removeItem('tb_autologin'); } catch (e) { } }
    }, 300);
}

(function () {
    const sp = window.showSettingsPanel; if (typeof sp !== 'function') return;
    window.showSettingsPanel = showSettingsPanel = function (id) { const r = sp.apply(this, arguments); try { suInitCard(); if (id === 'salons') suRenderList(); } catch (e) { } return r; };
    setInterval(() => { try { if (currentUser) suInitCard(); } catch (e) { } }, 4000);
})();
