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
    if (typeof firebase === 'undefined' || !firebase.auth || !firebase.database) return bad('لا يوجد اتصال بالإنترنت حاليًا. حاول بعد ثوانٍ');
    suBusy = true; const go = document.getElementById('su-go'); if (go) { go.disabled = true; go.textContent = 'لحظات...'; }
    const fail = m => { suBusy = false; if (go) { go.disabled = false; go.textContent = 'ابدأ الآن'; } bad(m); };
    let cred = null;
    try {
        if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
        cred = await firebase.auth().createUserWithEmailAndPassword(email, pw);
        try { cred.user.sendEmailVerification(); } catch (x) { }
    } catch (e) {
        const c = (e && e.code) || '';
        return fail(/email-already-in-use/.test(c) ? 'الإيميل ده مسجّل قبل كده. ارجع واكتبه في شاشة الدخول' : /invalid-email/.test(c) ? 'الإيميل مش صحيح' : /weak-password/.test(c) ? 'كلمة المرور ضعيفة، اختار غيرها' : /network/.test(c) ? 'لا يوجد اتصال بالإنترنت' : 'تعذر إنشاء الصالون. جرّب تاني بعد شوية');
    }
    const at = Date.now(), uid = cred.user.uid, wa2 = (dial ? '+' + dial : '') + wa;
    try {
        const st = suMakeState({ name, owner, email, country, city, wa: wa2, at }, pw), d = firebase.database();
        await d.ref('salons/' + uid).set(st);
        await d.ref('signups/' + uid).set({ name, owner, email, country, city, wa: wa2, createdAt: at, trialEnds: at + SU_TRIAL_DAYS * 864e5, src: suSource() });   // لازم يتسجل، وإلا ماتعرفش الصالون وماتفعّلوش
    } catch (e) {
        try { await cred.user.delete(); } catch (x) { }       // مانسيبش حساب من غير بيانات، عشان الاسم يفضل متاح
        return fail('تعذر حفظ بيانات الصالون. جرّب تاني');
    }
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(LS_DIRTY); localStorage.removeItem(LS_BASE); localStorage.setItem('tb_sync_email', email); localStorage.removeItem('tb_sync_pass'); localStorage.setItem('tb_last_user', 'admin'); localStorage.setItem('tb_autologin', String(Date.now())); } catch (e) { }
    gateRender('check'); setTimeout(() => location.reload(), 200);
}
// مصدر التسجيل: ?src= أو ?ref= في اللينك (بيتحفظ أول ما الزائر يفتح الموقع)، وإلا «مباشر»
function suSource() {
    try { let s = localStorage.getItem('tb_src'); if (!s) { const q = new URLSearchParams(location.search); s = (q.get('src') || q.get('ref') || '').replace(/[^\w\u0600-\u06FF .-]/g, '').slice(0, 40); } return s || 'مباشر'; } catch (e) { return 'مباشر'; }
}
try { if (!localStorage.getItem('tb_src')) { const q = new URLSearchParams(location.search), s = (q.get('src') || q.get('ref') || '').replace(/[^\w\u0600-\u06FF .-]/g, '').slice(0, 40); if (s) localStorage.setItem('tb_src', s); } } catch (e) { }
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
