// ===== التجربة المجانية (14 يوم) + القفل + كود التفعيل + معالج الإعداد الأول للصالونات الجديدة =====
const TR_SALT = 'tb-act-1';
const trIsNew = () => { try { return bpSid() !== '' && appState.salonMeta && appState.salonMeta.trialEnds > 0; } catch (e) { return false; } };
function actCode(uid) { const h = hashPass(String(uid), TR_SALT).slice(0, 10).toUpperCase(); return h.slice(0, 5) + '-' + h.slice(5); }
const trDaysLeft = () => Math.ceil((appState.salonMeta.trialEnds - Date.now()) / 864e5);
const trActive = () => trIsNew() && !appState.salonMeta.activated;
function trWaHref(txt) { const n = ((appState.salonInfo && appState.salonInfo.name) || '').trim(); return 'https://wa.me/' + SUPPORT_WA + '?text=' + encodeURIComponent('مرحباً، معاك صالون ' + (n || 'جديد') + '. ' + txt); }
function trBadge() {
    let b = document.getElementById('trial-badge');
    if (!trActive() || !currentUser) { if (b) b.remove(); return; }
    const d = trDaysLeft();
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.id = 'trial-badge'; b.onclick = () => trLockShow(true); const s = document.getElementById('sync-ind'); s && s.parentNode.insertBefore(b, s); }
    b.className = 'fx-shim'; b.style.cssText = 'font-size:11px;white-space:nowrap;padding:4px 8px;border:1px solid rgba(212,175,55,.5);border-radius:999px;' + (d <= 3 ? 'animation:none;-webkit-text-fill-color:#f87171;color:#f87171;border-color:#f87171;' : '');
    b.textContent = d > 0 ? 'تجربة: باقي ' + d + ' يوم' : 'انتهت التجربة';
}
function trLockShow(soft) {
    let g = document.getElementById('trial-lock'); g && g.remove();
    const d = trDaysLeft(), over = d <= 0;
    g = document.createElement('div'); g.id = 'trial-lock'; g.className = 'fx-bg'; g.style.cssText = 'position:fixed;inset:0;z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto';
    g.innerHTML = `<div class="fx-card text-center"><svg class="app-logo fx-logo"><use href="#logo"/></svg><h2 class="fx-h"><span class="fx-shim">${over ? 'انتهت التجربة المجانية' : 'باقي ' + d + ' يوم في تجربتك'}</span></h2>
        <a href="${trWaHref('عايز أفعّل الاشتراك في البرنامج.')}" target="_blank" rel="noopener" class="fx-btn" style="text-decoration:none;text-align:center">تواصل لتفعيل الاشتراك</a>
        <input id="act-in" class="fx-in" dir="ltr" autocomplete="off" placeholder="كود التفعيل"><p id="act-msg" class="text-red-400 text-xs font-bold"></p>
        <button type="button" class="fx-btn2" onclick="trActivate()"><span class="fx-shim">تفعيل</span></button>
        ${over ? '' : '<button type="button" class="fx-link" onclick="document.getElementById(\'trial-lock\').remove()">متابعة التجربة</button>'}</div>`;
    document.body.appendChild(g);
}
function trActivate() {
    const v = (document.getElementById('act-in').value || '').trim().toUpperCase().replace(/\s/g, ''), ok = v === actCode(bpSid());
    if (!ok) { document.getElementById('act-msg').textContent = 'الكود غلط'; return; }
    appState.salonMeta.activated = true; appState.salonMeta.activatedAt = Date.now(); saveState(); document.getElementById('trial-lock')?.remove(); trBadge(); showToast('تم التفعيل. شكراً لك', 'success');
}
// ---- معالج الإعداد ----
let wzStep = 0;
const wzCanSetup = () => trIsNew() && !appState.salonMeta.setupDone && currentUser && currentUser.permissions && currentUser.permissions.catalog && currentUser.permissions.barbers;
function wzRender() {
    let g = document.getElementById('wz'); if (!g) { g = document.createElement('div'); g.id = 'wz'; g.className = 'fx-bg'; g.style.cssText = 'position:fixed;inset:0;z-index:450;display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto'; document.body.appendChild(g); }
    const dots = [0, 1, 2].map(i => `<i style="display:inline-block;width:${i === wzStep ? 22 : 8}px;height:8px;border-radius:9px;margin:0 3px;background:${i <= wzStep ? '#d4af37' : '#3a3322'};transition:.3s"></i>`).join('');
    let body = '';
    if (wzStep === 0) body = `<h2 class="fx-h"><span class="fx-shim">الحلاقين</span></h2><textarea id="wz-b" class="fx-in" rows="5" placeholder="اسم كل حلاق في سطر"></textarea>`;
    else if (wzStep === 1) body = `<h2 class="fx-h"><span class="fx-shim">الأسعار</span></h2><div style="max-height:46vh;overflow:auto;display:flex;flex-direction:column;gap:6px">${(appState.catalog || []).map(s => `<div style="display:flex;gap:8px;align-items:center"><span class="text-gray-200 text-xs" style="flex:1;text-align:right">${esc(s.name)}</span><input data-wz-s="${esc(s.id)}" type="number" min="0" value="${Number(s.price) || 0}" class="fx-in" style="width:90px;padding:.45rem"></div>`).join('')}</div>`;
    else body = `<h2 class="fx-h"><span class="fx-shim">رابط الحجز أونلاين</span></h2><input class="fx-in" dir="ltr" readonly value="${bpLink()}" onclick="this.select()" style="font-size:12px"><button type="button" class="fx-btn2" onclick="bpCopy()"><span class="fx-shim">نسخ الرابط</span></button>`;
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
function trTick() {
    try {
        if (!currentUser || typeof cloudSynced === 'undefined' || !cloudSynced) return;
        trBadge();
        if (trActive() && trDaysLeft() <= 0 && !document.getElementById('trial-lock')) trLockShow();
        if (wzCanSetup() && !document.getElementById('wz') && !document.getElementById('trial-lock')) { wzStep = 0; wzRender(); }
    } catch (e) { }
}
setInterval(trTick, 2000);
