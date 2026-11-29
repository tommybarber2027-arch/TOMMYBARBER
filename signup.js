// ===== تسجيل صالون جديد: حساب منفصل وبيانات منفصلة لكل صالون =====
// الصالون بيتسجّل باسمه + باسورد. من ورا الستارة بنحوّل الاسم لهوية داخلية في Firebase Authentication
// وبياناته بتتحفظ في مسار salons/<uid> والقواعد بتمنع أي صالون يقرا أو يكتب في بيانات غيره.
const SU_COUNTRIES = [['مصر', '20'], ['السعودية', '966'], ['الإمارات', '971'], ['الكويت', '965'], ['قطر', '974'], ['البحرين', '973'], ['عُمان', '968'], ['الأردن', '962'], ['لبنان', '961'], ['العراق', '964'], ['ليبيا', '218'], ['السودان', '249'], ['الجزائر', '213'], ['المغرب', '212'], ['تونس', '216'], ['دولة أخرى', '']];
const SU_EG = ['القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'القليوبية', 'كفر الشيخ', 'الغربية', 'المنوفية', 'البحيرة', 'الإسماعيلية', 'بورسعيد', 'السويس', 'دمياط', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط', 'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'الوادي الجديد', 'مطروح', 'شمال سيناء', 'جنوب سيناء'];
const SU_TRIAL_DAYS = 14;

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
        <h2 class="fx-h"><span class="fx-shim">✦ ${SU_TRIAL_DAYS} يوم مجاناً ✦</span></h2>
        <p id="su-msg" class="text-red-400 text-xs font-bold">${esc(msg || '')}</p>
        <select id="su-country" onchange="suCountryChanged()" class="${inp}">${SU_COUNTRIES.map(c => `<option>${c[0]}</option>`).join('')}</select>
        <div id="su-city-wrap">${suCityControl('مصر')}</div>
        <div class="flex gap-2" dir="ltr"><span id="su-dial" class="fx-in" style="width:auto;flex:none;color:var(--color-gold);font-weight:900">+20</span><input id="su-wa" type="tel" inputmode="numeric" autocomplete="off" placeholder="رقم الواتساب" class="${inp}" style="text-align:left"></div>
        <input id="su-name" autocomplete="off" maxlength="40" placeholder="اسم الصالون" class="${inp}">
        <input id="su-pw" type="password" autocomplete="new-password" dir="ltr" placeholder="كلمة المرور (6 على الأقل)" class="${inp}">
        <input id="su-pw2" type="password" autocomplete="new-password" dir="ltr" placeholder="أكّد كلمة المرور" class="${inp}">
        <button type="button" id="su-go" onclick="suSubmit()" class="fx-btn">ابدأ الآن</button>
        <button type="button" onclick="gateRender('form')" class="fx-link">رجوع</button>
    </div>`;
}
function suMakeState(info, pw) {
    const st = JSON.parse(JSON.stringify(defaultState)), adm = st.users.find(u => u.id === 'u-admin');
    delete adm.password; delete adm.pin; adm.username = 'admin'; adm.displayName = 'المدير'; adm.roleTitle = 'مدير';
    st.users = [adm]; setUserPass(adm, pw); adm.mustChange = false;      // بعد التسجيل بيدخل مباشرة من غير باسورد جديد ولا كود
    st.salonInfo = { name: info.name, sub: 'صالون رجالي', address: '', phone: info.wa, paymentNumbers: '', country: info.country, city: info.city };
    st.barbers = []; st.clients = []; st.advances = []; st.invoices = []; st.attendanceRecords = {}; st.auditLogs = [];
    st.salonMeta = { createdAt: info.at, trialEnds: info.at + SU_TRIAL_DAYS * 864e5 };
    st.features = { partners: false }; st.authVersion = 3; st.permsV2 = true; st._ts = info.at; st.appVer = APP_BUILD;
    return st;
}
let suBusy = false;
async function suSubmit() {
    if (suBusy) return;
    const v = id => (document.getElementById(id).value || '').trim();
    const country = v('su-country'), city = v('su-city'), name = v('su-name').replace(/\s+/g, ' '), pw = document.getElementById('su-pw').value, pw2 = document.getElementById('su-pw2').value;
    const dial = (SU_COUNTRIES.find(x => x[0] === country) || ['', ''])[1];
    let wa = v('su-wa').replace(/[^0-9]/g, ''); if (wa.startsWith('00')) wa = wa.slice(2); if (dial && wa.startsWith(dial)) wa = wa.slice(dial.length); wa = wa.replace(/^0+/, '');
    const bad = m => { const p = document.getElementById('su-msg'); if (p) p.textContent = m; };
    if (name.length < 2) return bad('اكتب اسم الصالون');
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
        cred = await firebase.auth().createUserWithEmailAndPassword(salonEmail(name), pw);
    } catch (e) {
        const c = (e && e.code) || '';
        return fail(/email-already-in-use/.test(c) ? 'الاسم ده مستخدم، جرّب اسم تاني' : /weak-password/.test(c) ? 'كلمة المرور ضعيفة، اختار غيرها' : /network/.test(c) ? 'مفيش اتصال بالنت' : 'تعذر إنشاء الصالون. جرّب تاني بعد شوية');
    }
    const at = Date.now(), uid = cred.user.uid, wa2 = (dial ? '+' + dial : '') + wa;
    try {
        const st = suMakeState({ name, country, city, wa: wa2, at }, pw), d = firebase.database();
        await d.ref('salons/' + uid).set(st);
        await d.ref('signups/' + uid).set({ name, country, city, wa: wa2, createdAt: at, trialEnds: st.salonMeta.trialEnds }).catch(() => { });
    } catch (e) {
        try { await cred.user.delete(); } catch (x) { }       // مانسيبش حساب من غير بيانات، عشان الاسم يفضل متاح
        return fail('تعذر حفظ بيانات الصالون. جرّب تاني');
    }
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(LS_DIRTY); localStorage.removeItem(LS_BASE); localStorage.setItem('tb_sync_email', salonEmail(name)); localStorage.setItem('tb_sync_pass', pw); localStorage.setItem('tb_last_user', 'admin'); localStorage.setItem('tb_autologin', String(Date.now())); } catch (e) { }
    gateRender('check'); setTimeout(() => location.reload(), 200);
}
// قايمة الصالونات المسجّلة: بتظهر لصاحب البرنامج بس (من صالونه الأساسي)
function suRenderList() {
    const el = document.getElementById('set-signups-card'); if (!el) return;
    const show = isMaster(currentUser) && cloudNode === CLOUD_NODE && !!cloudAuthed;
    el.classList.toggle('hidden', !show); if (!show) return; el.dataset.loaded = '1';
    el.innerHTML = '<h3 class="text-sm font-black text-gold">الصالونات المسجّلة</h3><p class="text-gray-400">جاري التحميل...</p>';
    firebase.database().ref('signups').once('value').then(s => {
        const o = s.val() || {}, rows = Object.keys(o).map(k => Object.assign({ uid: k }, o[k])).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        el.innerHTML = `<h3 class="text-sm font-black text-gold">الصالونات المسجّلة (${rows.length})</h3>` + (rows.length ? rows.map(r => {
            const d = new Date(r.createdAt || 0), left = Math.ceil(((r.trialEnds || 0) - Date.now()) / 864e5);
            return `<div class="border-t border-bordergold/40 pt-2 flex items-center justify-between gap-2"><div><b class="text-white">${esc(r.name)}</b><div class="text-gray-400">${esc(r.country)} - ${esc(r.city)} • ${d.toLocaleDateString('en-GB')} • ${left > 0 ? 'باقي ' + left + ' يوم تجربة' : 'انتهت التجربة'}</div></div><div class="shrink-0 text-left" dir="ltr"><a href="https://wa.me/${String(r.wa || '').replace(/[^0-9]/g, '')}" target="_blank" rel="noopener" class="text-[#25D366] font-bold">${esc(r.wa)}</a><div class="text-gold font-black select-all">${actCode(r.uid)}</div></div></div>`;
        }).join('') : '<p class="text-gray-500">لسه مفيش صالونات اتسجلت.</p>');
    }).catch(() => { el.innerHTML = '<h3 class="text-sm font-black text-gold">الصالونات المسجّلة</h3><p class="text-gray-500">مش قادر أقرا القايمة. اتأكد من نشر القواعد الجديدة.</p>'; });
}
function suInitCard() {
    const el = document.getElementById('set-signups-card'); if (!el) return;
    const show = isMaster(currentUser) && cloudNode === CLOUD_NODE && !!cloudAuthed;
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
