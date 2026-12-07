// ===================== تسجيل موظف جديد عن بُعد (صفحة apply.html) =====================
// الموظف الجديد بيفتح الرابط من موبايله، يكتب اسمه ويرفع صورته وبطاقته (وش وضهر)، والطلب بيوصل هنا في تبويب "الفريق" للمراجعة والاعتماد.
// صور البطاقة بتتخزن بشكل مؤقت في staff_signups_s لحد ما تعتمد الطلب، وبعدين بترفع على Firebase Storage في مسار staff_ids/<uid الصالون>/ (قواعد منفصلة ومحصورة عليك وعلى صاحب البرنامج بس — لا تظهر لمتابعين ولا لحد تاني خالص).
let stListening = false, stIdListening = false, stPending = null, stData = {}, stIdData = {};
function stUid() { try { const u = firebase.auth().currentUser; return (u && u.uid) || null; } catch (e) { return null; } }
function stSid() { return stUid() || ''; }
function stPath() { const s = stSid(); return s ? 'staff_signups_s/' + s : ''; }
function stLink() { const s = stSid(); return s ? (location.origin + location.pathname.replace(/[^/]*$/, '') + 'apply.html?s=' + s) : ''; }
function stListen() {
    if (!db || stListening) return; const p = stPath(); if (!p) return; stListening = true;
    db.ref(p).on('value', snap => { stData = snap.val() || {}; try { stRender(); } catch (e) { } }, () => { });
    stIdListen();
}
function stIdListen() {
    if (!db || stIdListening) return; const uid = stUid(); if (!uid) return; stIdListening = true;
    db.ref('staff_ids_s/' + uid).on('value', snap => { stIdData = snap.val() || {}; try { stInjectIdButtons(); } catch (e) { } }, () => { });
}
function stCount() { return Object.keys(stData || {}).length; }
function stBadge() {
    const n = stCount(), t = document.getElementById('tab-barbers');
    if (t && !t.querySelector('svg')) t.textContent = 'الفريق' + (n ? ` (${n})` : '');
}
function stCopy() {
    const l = stLink(); if (!l) { showToast('لازم تكون داخل بحساب صالون متزامن مع السحابة', 'error'); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(() => showToast('تم نسخ رابط التسجيل'), () => askBox('رابط تسجيل موظف جديد', `<input dir="ltr" readonly value="${esc(l)}" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-gold" onclick="this.select()">`, () => { }, 'تمام'));
}
function stQrShow() {
    const l = stLink(), box = document.getElementById('st-qr'); if (!box) return;
    if (!l) { box.textContent = ''; return; }
    const c = (typeof qrCanvas === 'function') ? qrCanvas(l, 640) : null;
    if (!c) { box.textContent = ''; return; }
    c.style.cssText = 'width:130px;height:130px;border-radius:12px;background:#fff'; box.innerHTML = ''; box.appendChild(c);
}
function stReject(key) {
    askBox('رفض طلب التسجيل', '<p class="text-gray-300 text-xs">هيتحذف الطلب نهائياً ومش هيظهر عندك تاني.</p>', () => {
        const p = stPath(); if (p && db) db.ref(p + '/' + key).remove().catch(() => showToast('تعذر الحذف. جرب تاني', 'error'));
    }, 'رفض وحذف');
}
function stApprove(key) {
    const r = (stData || {})[key]; if (!r) return;
    stPending = { key: key, photo: r.photo || '', idFront: r.idFront || '', idBack: r.idBack || '' };
    openBarberModal(null);
    setTimeout(() => {
        const n = document.getElementById('edit-barber-name'); if (n) n.value = r.name || '';
        const p1 = document.getElementById('edit-barber-phone1'); if (p1 && r.phone) p1.value = r.phone;
        try { if (typeof autoEnName === 'function') autoEnName(); } catch (e) { }
        showToast('راجع بيانات الموظف وكمّل الناقص، وبعدين دوس "حفظ" عشان يتضاف للفريق');
    }, 30);
}
function stViewPhoto(key, which) {
    const r = (stData || {})[key]; if (!r) return;
    const src = which === 'front' ? r.idFront : which === 'back' ? r.idBack : r.photo; if (!src) return;
    const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.9);display:flex;align-items:center;justify-content:center;padding:16px'; o.onclick = () => o.remove();
    o.innerHTML = `<img src="${src}" style="max-width:100%;max-height:100%;border-radius:12px;object-fit:contain">`;
    document.body.appendChild(o);
}
function stViewStoredId(barberId, which) {
    const rec = (stIdData || {})[barberId]; const src = rec && (which === 'front' ? rec.front : rec.back);
    if (!src) { showToast('مفيش صورة محفوظة'); return; }
    const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.9);display:flex;align-items:center;justify-content:center;padding:16px'; o.onclick = () => o.remove();
    o.innerHTML = `<img src="${src}" style="max-width:100%;max-height:100%;border-radius:12px;object-fit:contain">`;
    document.body.appendChild(o);
}
function stRender() {
    stBadge();
    const root = document.getElementById('view-barbers'); if (!root) return;
    if (!currentUser || !currentUser.permissions || !currentUser.permissions.barbers) return;
    let box = document.getElementById('st-signups-root');
    const keys = Object.keys(stData || {}).sort((a, b) => (Number((stData[b] || {}).createdAt) || 0) - (Number((stData[a] || {}).createdAt) || 0));
    const link = stLink();
    const html = `
      <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs">
        <h3 class="text-sm font-black text-gold">تسجيل موظف جديد عن بُعد</h3>
        <p class="text-gray-400 leading-relaxed">ابعت الرابط ده للموظف الجديد، يفتحه من موبايله ويكتب اسمه ويرفع صورته وبطاقته (وش وضهر)، والطلب بيوصلك هنا تراجعه وتكمّل أي حاجة ناقصة وتدوس "اعتماد" عشان يتضاف للفريق.</p>
        <div class="flex gap-2 items-center"><input dir="ltr" readonly value="${esc(link)}" onclick="this.select()" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-gold text-xs"><button onclick="stCopy()" class="px-4 py-2 bg-gold text-black font-black rounded-xl text-xs shrink-0">نسخ</button></div>
        <div id="st-qr" class="text-gray-400"></div>
      </div>
      ${keys.length ? keys.map(k => { const r = stData[k] || {}; return `
        <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-2 text-xs">
          <div class="flex items-center gap-3">
            ${r.photo ? `<img src="${r.photo}" onclick="stViewPhoto('${k}','photo')" style="width:52px;height:52px;border-radius:14px;object-fit:cover;cursor:pointer" class="border border-bordergold shrink-0">` : '<div style="width:52px;height:52px;border-radius:14px" class="bg-darkbg border border-bordergold shrink-0"></div>'}
            <div class="flex-1"><b class="text-white text-sm">${esc(r.name || '؟')}</b>${r.phone ? `<div class="text-gray-400 font-mono" dir="ltr">${esc(r.phone)}</div>` : ''}</div>
          </div>
          <div class="flex gap-2">
            ${r.idFront ? `<button onclick="stViewPhoto('${k}','front')" class="flex-1 py-2 rounded-xl bg-darkbg border border-bordergold text-gray-200 font-bold">البطاقة - وش</button>` : ''}
            ${r.idBack ? `<button onclick="stViewPhoto('${k}','back')" class="flex-1 py-2 rounded-xl bg-darkbg border border-bordergold text-gray-200 font-bold">البطاقة - ضهر</button>` : ''}
          </div>
          <div class="flex gap-2"><button onclick="stApprove('${k}')" class="flex-1 py-2.5 rounded-xl bg-gold text-black font-black">اعتماد كموظف</button><button onclick="stReject('${k}')" class="py-2.5 px-4 rounded-xl border border-red-800/60 text-red-300 font-bold">رفض</button></div>
        </div>`; }).join('') : ''}
    `;
    if (!box) {
        box = document.createElement('div'); box.id = 'st-signups-root'; box.className = 'space-y-3 mb-4';
        root.insertBefore(box, root.firstChild);
    }
    box.innerHTML = html;
    try { stQrShow(); } catch (e) { }
}
// ---------- لما تعتمد طلب: بيحفظ صورة الموظف العادية على بياناته (زي أي صورة موظف)، وصور البطاقة في مسار منفصل تماماً (staff_ids_s) محصور على حسابك بس ومش بيتزامن مع الـ JSON الكبير بتاع الصالون ولا بيتبعت لأي متابع أو صفحة عامة. بنمسح الطلب بس بعد ما تتأكد إن صور البطاقة اتحفظت فعلاً. ----------
// ملحوظة: Firebase Storage محتاج خطة Blaze مدفوعة مش مفعّلة على المشروع دلوقتي، فاستخدمنا مسار منفصل في قاعدة البيانات نفسها بدل Storage.
(function () {
    const orig = window.saveBarber; if (typeof orig !== 'function') return;
    window.saveBarber = saveBarber = function (e) {
        const pend = stPending;
        const before = (appState.barbers || []).length;
        const r = orig.apply(this, arguments);
        if (pend) {
            const nb = appState.barbers.length > before ? appState.barbers[appState.barbers.length - 1] : null;
            if (nb) {
                stPending = null;
                if (pend.photo && !nb.photo) { nb.photo = pend.photo; saveState(); }
                const uid = stUid(), p = stPath();
                if (uid && db && (pend.idFront || pend.idBack)) {
                    const rec = { at: Date.now() }; if (pend.idFront) rec.front = pend.idFront; if (pend.idBack) rec.back = pend.idBack;
                    db.ref('staff_ids_s/' + uid + '/' + nb.id).set(rec).then(() => {
                        if (p && pend.key) db.ref(p + '/' + pend.key).remove().catch(() => { });
                    }).catch(() => { showToast('اتضاف الموظف، بس حصلت مشكلة في حفظ صور البطاقة. الطلب الأصلي لسه موجود في قايمة طلبات التسجيل، جرب تعتمده تاني', 'error'); });
                } else if (p && pend.key) {
                    db.ref(p + '/' + pend.key).remove().catch(() => { });
                }
            } else {
                stPending = pend; // الحفظ فشل (مثلاً بيانات ناقصة) - نسيب الطلب جاهز عشان يحاول تاني
            }
        }
        return r;
    };
})();
(function () {
    const r = window.closeModal; if (typeof r !== 'function') return;
    window.closeModal = closeModal = function (id) { const out = r.apply(this, arguments); if (id === 'barber-modal') stPending = null; return out; };
})();
function stInjectIdButtons() {
    Object.keys(stIdData || {}).forEach(bid => {
        const rec = stIdData[bid] || {}; if (!rec.front && !rec.back) return;
        const editBtn = document.querySelector(`#barbers-manage-grid [onclick="openBarberModal('${bid}')"]`); if (!editBtn) return;
        const row = editBtn.parentElement; if (!row || row.querySelector('.st-id-btn')) return;
        const mk = (which, label) => { const bt = document.createElement('button'); bt.className = 'st-id-btn px-3 py-1.5 rounded-xl border border-bordergold bg-darkbg hover:border-gold text-xs font-bold text-gray-300'; bt.textContent = label; bt.onclick = () => stViewStoredId(bid, which); return bt; };
        if (rec.front) row.appendChild(mk('front', 'بطاقة - وش'));
        if (rec.back) row.appendChild(mk('back', 'بطاقة - ضهر'));
    });
}
(function () {
    const r = window.renderBarbersManage; if (typeof r !== 'function') return;
    window.renderBarbersManage = renderBarbersManage = function () { const out = r.apply(this, arguments); try { stRender(); } catch (e) { } try { stInjectIdButtons(); } catch (e) { } return out; };
})();
