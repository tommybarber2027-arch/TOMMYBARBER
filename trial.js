// ===== تفعيل الصالونات الجديدة (يدوي من صاحب البرنامج) + معالج الإعداد الأول =====
// حالة التفعيل بتتقرا من السيرفر (signups/<uid>/activeUntil) ومحدش يقدر يغيّرها من جهازه، والقواعد بترفض أي كتابة بعد انتهاء المدة.
const SALON_FOREVER = 4e12;
const salonAcc = { known: false, until: 0, uid: '', ref: null, trial: false, stopped: false };
const isNewSalon = () => { try { return bpSid() !== '' && !!cloudAuthed; } catch (e) { return false; } };
function accCache(uid, v) { try { const k = 'tb_acc_' + uid; if (v === undefined) return Number(localStorage.getItem(k) || 0); localStorage.setItem(k, String(v || 0)); } catch (e) { return 0; } }
// ميزات بيتحكم فيها صاحب البرنامج لكل صالون جديد (signups/<uid>/feat): false = مخفية، وغير كده = شغّالة
const FEAT_TABS = { bookings: 'bookings', queue: 'queue', attendance: 'attendance', partners: 'partners', finance: 'finance', archive: 'archive' };
// كل ميزة مقفولة بتتشال خالص من الشاشة (مش بس تتعطّل): التبويب والشاشة وأي كارت أو زرار تابع لها
const FEAT_CSS = {
    bookings: '#tab-bookings,#view-bookings,#foot-bar,#al-stack,[data-feat~=bookings]',
    queue: '#tab-queue,#view-queue',
    attendance: '#tab-attendance,#view-attendance,#barber-att-row,#barber-att-fields,[data-feat~=attendance]',
    partners: '#tab-partners,#view-partners,#fin-t-partners,#fin-p-partners,[data-feat~=partners]',
    finance: '#tab-finance,#view-finance,#view-drawer,[data-feat~=finance]',
    archive: '#tab-archive,#view-archive,[data-feat~=archive]',
    products: '#cat-t-prod,#prod-root',
    chairs: '#chair-card,#chair-row',
    wheel: '#wh-hdr,#wh-box',
    offers: '#of-box,#of-btn',
    branches: '#br-card'
};
(function () { try { const st = document.createElement('style'); st.id = 'feat-css'; st.textContent = Object.keys(FEAT_CSS).map(k => 'body.fo-' + k + ' :is(' + FEAT_CSS[k] + '){display:none!important}').join('\n'); document.head.appendChild(st); } catch (e) { } })();
let salonFeat = {};
const featOff = key => salonFeat && salonFeat[key] === false;
function applyFeat() {
    try { Object.keys(FEAT_CSS).forEach(k => document.body.classList.toggle('fo-' + k, featOff(k))); } catch (e) { }
    try { document.querySelectorAll('.nav-btn').forEach(b => { const m = (b.id || '').replace('tab-', ''); if (FEAT_TABS[m] && featOff(FEAT_TABS[m])) b.classList.add('hidden'); }); } catch (e) { }
    try { const cur = document.querySelector('.view-section:not(.hidden)'); if (cur) { const m = cur.id.replace('view-', ''); if (FEAT_TABS[m] && featOff(FEAT_TABS[m])) switchTab('pos'); } } catch (e) { }
}
function accStart() {
    const uid = bpSid(); if (!uid || salonAcc.uid === uid) return;
    salonAcc.uid = uid; salonAcc.until = accCache(uid) || 0;
    try { const f = JSON.parse(localStorage.getItem('tb_feat_' + uid) || 'null'); if (f && typeof f === 'object') { salonFeat = f; applyFeat(); } } catch (e) { }
    try {
        // المدة الفعلية: activeUntil لو صاحب البرنامج فعّل/أوقف (1 = موقوف)، وإلا التجربة المجانية trialEnds (3 أيام من التسجيل). نفس الحساب في قواعد Firebase
        salonAcc.ref = firebase.database().ref('signups/' + uid);
        salonAcc.ref.on('value', s => {
            const v = s.val() || {}, hasA = v.activeUntil != null && v.activeUntil !== '';
            salonAcc.known = true; salonAcc.trial = !hasA && Number(v.trialEnds || 0) > 0; salonAcc.stopped = hasA && Number(v.activeUntil) <= 1;
            salonAcc.until = hasA ? Number(v.activeUntil) : Number(v.trialEnds || 0);
            salonFeat = (v.feat && typeof v.feat === 'object') ? v.feat : {}; try { localStorage.setItem('tb_feat_' + uid, JSON.stringify(salonFeat)); } catch (e) { } applyFeat();
            accCache(uid, salonAcc.until); trTick(); if (salonPushOk() && typeof isDirty === 'function' && isDirty()) pushCloud();
        }, () => { salonAcc.known = true; });
    } catch (e) { }
}
const accActive = () => salonAcc.until > Date.now();
function salonPushOk() { if (!isNewSalon()) return true; return accActive(); }
const accDays = () => Math.ceil((salonAcc.until - Date.now()) / 864e5);
function trWaHref(txt) { const n = ((appState.salonInfo && appState.salonInfo.name) || '').trim(); return 'https://wa.me/' + SUPPORT_WA + '?text=' + encodeURIComponent('مرحباً، معاك صالون ' + (n || 'جديد') + '. ' + txt); }
function trBadge() {
    let b = document.getElementById('trial-badge');
    if (!isNewSalon() || !currentUser || !accActive() || salonAcc.until >= SALON_FOREVER) { if (b) b.remove(); return; }
    const d = accDays();
    if (!b) { b = document.createElement('a'); b.id = 'trial-badge'; b.target = '_blank'; b.rel = 'noopener'; const s = document.getElementById('sync-ind'); s && s.parentNode.insertBefore(b, s); }
    b.href = trWaHref('عايز أجدد اشتراكي.'); b.className = 'fx-shim';
    b.style.cssText = 'font-size:11px;white-space:nowrap;padding:4px 8px;border:1px solid rgba(212,175,55,.5);border-radius:999px;text-decoration:none;' + (d <= 3 ? 'animation:none;-webkit-text-fill-color:#f87171;color:#f87171;border-color:#f87171;' : '');
    b.textContent = (salonAcc.trial ? 'تجربة مجانية: باقي ' : 'باقي ') + d + ' يوم';
}
function trOverlay() {
    let g = document.getElementById('trial-lock');
    const need = isNewSalon() && currentUser && !accActive() && (salonAcc.known || salonAcc.until > 0);
    if (!need) { if (g) g.remove(); return; }
    const expired = salonAcc.until > 0, title = salonAcc.stopped ? 'الحساب موقوف' : salonAcc.trial ? 'خلصت الفترة التجريبية' : 'انتهى اشتراكك';
    if (g && g.dataset.k === (expired ? 'e' : 'p')) return; g && g.remove();
    g = document.createElement('div'); g.id = 'trial-lock'; g.dataset.k = expired ? 'e' : 'p'; g.className = 'fx-bg'; g.style.cssText = 'position:fixed;inset:0;z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto';
    g.innerHTML = `<div class="fx-card text-center"><svg class="app-logo fx-logo"><use href="#logo"/></svg><h2 class="fx-h"><span class="fx-shim">${expired ? title : 'تم استلام طلبك ✓'}</span></h2>
        <p class="text-gray-300 text-xs leading-relaxed" style="margin:0">${expired ? (salonAcc.trial ? 'خلصت التجربة المجانية. كلّمنا على واتساب عشان نفعّل اشتراكك، وكل بياناتك محفوظة.' : 'تواصل معانا لتجديد الاشتراك وكل بياناتك محفوظة.') : 'تم استلام طلبك. سنتواصل معك على الواتس لتفعيل حسابك، وأول ما نفعّله البرنامج هيفتح لوحده.<br><br>اسم المستخدم بتاعك للدخول: <b dir="ltr" class="text-gold">' + esc((appState.salonInfo && appState.salonInfo.ownerEmail) || (function () { try { return localStorage.getItem('tb_sync_email') || ''; } catch (e) { return ''; } })()) + '</b><br>بعتنالك رسالة تأكيد على الإيميل ده.'}</p>
        <a href="${trWaHref(expired ? (salonAcc.trial ? 'خلصت التجربة وعايز أفعّل اشتراكي.' : 'عايز أجدد اشتراكي.') : 'سجّلت في البرنامج وعايز أفعّل حسابي.')}" target="_blank" rel="noopener" class="fx-btn" style="text-decoration:none;text-align:center">كلّمنا على واتساب</a>
        <button type="button" class="fx-link" onclick="logoutUser()">خروج</button></div>`;
    document.body.appendChild(g);
}
// ---- معالج الإعداد (بعد التفعيل فقط) ----
let wzStep = 0;
const wzCanSetup = () => isNewSalon() && accActive() && appState.salonMeta && !appState.salonMeta.setupDone && currentUser && currentUser.permissions && currentUser.permissions.catalog && currentUser.permissions.barbers;
function wzRender() {
    let g = document.getElementById('wz'); if (!g) { g = document.createElement('div'); g.id = 'wz'; g.className = 'fx-bg'; g.style.cssText = 'position:fixed;inset:0;z-index:450;display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto'; document.body.appendChild(g); }
    const dots = [0, 1, 2].map(i => `<i style="display:inline-block;width:${i === wzStep ? 22 : 8}px;height:8px;border-radius:9px;margin:0 3px;background:${i <= wzStep ? '#d4af37' : '#3a3322'};transition:.3s"></i>`).join('');
    let body = '';
    if (wzStep === 0) body = `<h2 class="fx-h"><span class="fx-shim">المصففين</span></h2><textarea id="wz-b" class="fx-in" rows="5" placeholder="اسم كل مصفف شعر في سطر"></textarea>`;
    else if (wzStep === 1) body = `<h2 class="fx-h"><span class="fx-shim">الأسعار</span></h2><div style="max-height:46vh;overflow:auto;display:flex;flex-direction:column;gap:6px">${(appState.catalog || []).map(s => `<div style="display:flex;gap:8px;align-items:center"><span class="text-gray-200 text-xs" style="flex:1;text-align:right">${esc(s.name)}</span><input data-wz-s="${esc(s.id)}" type="number" min="0" value="${Number(s.price) || 0}" class="fx-in" style="width:90px;padding:.45rem"></div>`).join('')}</div>`;
    else body = `<h2 class="fx-h"><span class="fx-shim">رابط الحجز أونلاين</span></h2><input class="fx-in" dir="ltr" readonly value="${bpLink()}" onclick="this.select()" style="font-size:12px">`;
    g.innerHTML = `<div class="fx-card text-center" style="margin:auto"><div>${dots}</div>${body}<button type="button" class="fx-btn" onclick="wzNext()">${wzStep === 2 ? 'ابدأ الشغل' : 'التالي'}</button><button type="button" class="fx-link" onclick="wzDone()">تخطي</button></div>`;
}
function wzNext() {
    if (wzStep === 0) {
        const names = (document.getElementById('wz-b').value || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 30);
        names.forEach((n, i) => appState.barbers.push({ id: 'b-' + Date.now() + '-' + i, name: n, phone1: '', phone2: '', role: 'barber', payType: 'commission', baseSalary: 0, commissionPct: 30, skinPct: 0, shiftStart: '12:00', lateHourRate: 0 }));
    } else if (wzStep === 1) {
        document.querySelectorAll('[data-wz-s]').forEach(i => { const s = appState.catalog.find(x => x.id === i.getAttribute('data-wz-s')); const v = Number(i.value); if (s && v >= 0) s.price = v; });
    } else return wzDone();
    saveState(); try { renderAll(); } catch (e) { } wzStep++; wzRender();
}
function wzDone() { appState.salonMeta.setupDone = true; saveState(); document.getElementById('wz')?.remove(); try { renderAll(); } catch (e) { } }
// بعد ربط جهاز جديد بالإيميل والباسورد: باسورد المدير جوه البرنامج بيتطابق مع الباسورد اللي كتبه (مهم بعد استرجاع الباسورد بالإيميل)
function ownerPassSync() {
    // اتعطّلت: كانت بتغيّر باسورد المدير جوه البرنامج لباسورد الحساب أول ما يتربط جهاز جديد (وده كان بيغيّره على كل الأجهزة)
    try { localStorage.removeItem('tb_owner_sync'); } catch (e) { }
}
// تنبيه انتهاء الاشتراك: مرة واحدة بس في كل مرة يفتح فيها البرنامج، في آخر 5 أيام قبل انتهاء الاشتراك (مش للتجربة المجانية، ليها رسالتها بتاعتها في trOverlay)
let renewBannerShown = false;
function trRenewBanner() {
    if (renewBannerShown || !isNewSalon() || !currentUser || salonAcc.trial || !accActive() || salonAcc.until >= SALON_FOREVER) return;
    const d = accDays(); if (d > 5) return;
    renewBannerShown = true;
    const el = document.createElement('div'); el.id = 'renew-bar';
    el.style.cssText = 'position:fixed;bottom:0;left:0;right:0;z-index:9997;background:#2a1405;border-top:2px solid #f87171;color:#fde6e6;font-weight:800;font-size:13px;padding:10px 12px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;direction:rtl;text-align:center';
    const s = document.createElement('span'); s.style.cssText = 'flex-basis:100%;line-height:1.6';
    s.textContent = 'باقي ' + d + ' يوم بس على انتهاء اشتراكك. جدده عشان البرنامج ما يتوقفش.';
    const b = document.createElement('a'); b.target = '_blank'; b.rel = 'noopener'; b.href = trWaHref('عايز أجدد اشتراكي، فاضلي ' + d + ' يوم.'); b.textContent = 'جدّد على واتساب';
    b.style.cssText = 'background:linear-gradient(90deg,#f87171,#fca5a5);color:#2a1405;border:0;border-radius:9px;padding:6px 14px;font-weight:800;text-decoration:none';
    const x = document.createElement('button'); x.type = 'button'; x.textContent = 'تمام'; x.style.cssText = 'background:none;border:1px solid #f8717155;color:#fde6e6;border-radius:9px;padding:6px 12px;font-weight:700';
    x.onclick = () => el.remove();
    el.append(s, b, x); document.body.appendChild(el);
}
function trTick() {
    try {
        if (isNewSalon()) accStart();
        ownerPassSync();
        if (!currentUser) { document.getElementById('trial-lock')?.remove(); return; }
        trBadge(); trOverlay(); trRenewBanner();
        if (wzCanSetup() && !document.getElementById('wz') && !document.getElementById('trial-lock')) { wzStep = 0; wzRender(); }
    } catch (e) { }
}
setInterval(trTick, 2000);

// لو الميزة مقفولة من صاحب البرنامج، أي محاولة فتح شاشتها (من لينك أو اختصار) ترجع لشاشة الفاتورة
(function () { const st = window.switchTab; if (typeof st !== 'function') return; window.switchTab = switchTab = function (t) { if (FEAT_TABS[t] && featOff(FEAT_TABS[t])) { try { showToast('الميزة دي مش متاحة في اشتراكك. كلّمنا لتفعيلها', 'error'); } catch (e) { } t = 'pos'; arguments[0] = t; } return st.apply(this, arguments); }; })();
