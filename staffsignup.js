// ===================== تسجيل موظف جديد عن بُعد (صفحة apply.html) =====================
// الموظف الجديد بيفتح الرابط من موبايله، يكتب اسمه ويرفع صورته وبطاقته (وش وضهر)، والطلب بيوصل هنا في تبويب "الفريق" للمراجعة والاعتماد.
// صور البطاقة بتتخزن مؤقتاً في staff_signups_s لحد ما تعتمد الطلب، وبعدين بتتنقل لمسار staff_ids_s/<uid الصالون>/<id الموظف> — ده مسار منفصل تماماً عن الـ JSON الكبير بتاع الصالون، محصور القراءة والكتابة عليك إنت بس (صاحب الحساب)، ومش بيتزامن مع أي متابع أو صالون تاني ولا بيظهر في أي صفحة عامة. صور البطاقة لا تتحمّل على أي جهاز إلا لما حد يدوس يشوفها بنفسه.
let stListening = false, stPending = null, stData = {};
const ST_SPECIALTIES = { floor: 'أرضية', assistant: 'مساعد', barber: 'حلاق (مصفف شعر)', cashier: 'كاشير', manager: 'مدير', buffet: 'عامل بوفيه', cleaner: 'عامل نظافة', accountant: 'محاسب' };
const stSpecialtyLabel = k => ST_SPECIALTIES[k] || (k || '');
function stUid() { try { const u = firebase.auth().currentUser; return (u && u.uid) || null; } catch (e) { return null; } }
function stSid() { return stUid() || ''; }
function stPath() { const s = stSid(); return s ? 'staff_signups_s/' + s : ''; }
function stLink() { const s = stSid(); return s ? (location.origin + location.pathname.replace(/[^/]*$/, '') + 'apply.html?s=' + s) : ''; }
function stLinks() { return appState.stLinks = appState.stLinks || {}; }
function stListen() {
    if (!db || stListening) return; const p = stPath(); if (!p) return; stListening = true;
    db.ref(p).on('value', snap => { stData = snap.val() || {}; try { stRender(); } catch (e) { } }, () => { });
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
        const links = stLinks(); if (links[key]) { delete links[key]; saveState(); }
    }, 'رفض وحذف');
}
function stApprove(key) {
    const r = (stData || {})[key]; if (!r) return;
    stPending = { key: key, photo: r.photo || '', idFront: r.idFront || '', idBack: r.idBack || '', employeeUid: r.employeeUid || '', specialty: r.specialty || '' };
    openBarberModal(null);
    setTimeout(() => {
        const n = document.getElementById('edit-barber-name'); if (n) n.value = r.name || '';
        const p1 = document.getElementById('edit-barber-phone1'); if (p1 && r.phone) p1.value = r.phone;
        try { if (typeof autoEnName === 'function') autoEnName(); } catch (e) { }
        showToast('راجع بيانات الموظف وكمّل الناقص، وبعدين دوس "حفظ" عشان يتضاف للفريق');
    }, 30);
}
// ---------- طلب اتعمله موظف فعلاً بس فشل حفظ صور بطاقته بس (مشكلة شبكة مثلاً) - بنكمل حفظ الصور بس من غير ما نعمل موظف جديد تاني ----------
function stCompleteId(key) {
    const r = (stData || {})[key]; const bid = stLinks()[key]; if (!r || !bid) return;
    const uid = stUid(), p = stPath(); if (!uid || !db) return;
    const rec = { at: Date.now() }; if (r.idFront) rec.front = r.idFront; if (r.idBack) rec.back = r.idBack;
    showToast('جاري حفظ صور البطاقة...');
    db.ref('staff_ids_s/' + uid + '/' + bid).set(rec).then(() => {
        const b = (appState.barbers || []).find(x => x.id === bid); if (b) { b.idDoc = 1; saveState(); }
        if (p) db.ref(p + '/' + key).remove().catch(() => { });
        const links = stLinks(); if (links[key]) { delete links[key]; saveState(); }
        showToast('تم حفظ صور البطاقة');
    }).catch(() => showToast('لسه فيه مشكلة في الحفظ. جرب تاني بعد شوية', 'error'));
}
function stViewPhoto(key, which) {
    const r = (stData || {})[key]; if (!r) return;
    const src = which === 'front' ? r.idFront : which === 'back' ? r.idBack : r.photo; if (!src) return;
    const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.9);display:flex;align-items:center;justify-content:center;padding:16px'; o.onclick = () => o.remove();
    o.innerHTML = `<img src="${src}" style="max-width:100%;max-height:100%;border-radius:12px;object-fit:contain">`;
    document.body.appendChild(o);
}
// ---------- بتجيب صورة بطاقة موظف معتمد وقت ما حد يدوس يشوفها بس - مش بتتحمل على أي جهاز غير كده ----------
function stViewStoredId(barberId, which) {
    const uid = stUid(); if (!uid || !db) return;
    const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.9);display:flex;align-items:center;justify-content:center;padding:16px;color:#fff'; o.onclick = () => o.remove();
    o.innerHTML = '<div>جاري التحميل...</div>';
    document.body.appendChild(o);
    db.ref('staff_ids_s/' + uid + '/' + barberId + '/' + which).once('value').then(snap => {
        const src = snap.val(); if (!o.parentElement) return;
        o.innerHTML = src ? `<img src="${src}" style="max-width:100%;max-height:100%;border-radius:12px;object-fit:contain">` : '<div>لا توجد صورة محفوظة</div>';
    }).catch(() => { if (o.parentElement) o.innerHTML = '<div>حصلت مشكلة في التحميل</div>'; });
}
function stRender() {
    stBadge();
    const root = document.getElementById('view-barbers'); if (!root) return;
    if (!currentUser || !currentUser.permissions || !currentUser.permissions.barbers) return;
    let box = document.getElementById('st-signups-root');
    const links = stLinks();
    const keys = Object.keys(stData || {}).sort((a, b) => (Number((stData[b] || {}).createdAt) || 0) - (Number((stData[a] || {}).createdAt) || 0));
    const link = stLink();
    const html = `
      <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs">
        <h3 class="text-sm font-black text-gold">تسجيل موظف جديد عن بُعد</h3>
        <p class="text-gray-400 leading-relaxed">ابعت الرابط ده للموظف الجديد، يفتحه من موبايله ويكتب اسمه ويرفع صورته وبطاقته (وش وضهر)، والطلب بيوصلك هنا تراجعه وتكمّل أي حاجة ناقصة وتدوس "اعتماد" عشان يتضاف للفريق.</p>
        <div class="flex gap-2 items-center"><input dir="ltr" readonly value="${esc(link)}" onclick="this.select()" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-gold text-xs"><button onclick="stCopy()" class="px-4 py-2 bg-gold text-black font-black rounded-xl text-xs shrink-0">نسخ</button></div>
        <div id="st-qr" class="text-gray-400"></div>
      </div>
      ${keys.length ? keys.map(k => { const r = stData[k] || {}; const linkedBid = links[k]; return `
        <div class="bg-panelbg border border-bordergold rounded-2xl p-4 space-y-2 text-xs">
          <div class="flex items-center gap-3">
            ${r.photo ? `<img src="${r.photo}" onclick="stViewPhoto('${k}','photo')" style="width:52px;height:52px;border-radius:14px;object-fit:cover;cursor:pointer" class="border border-bordergold shrink-0">` : '<div style="width:52px;height:52px;border-radius:14px" class="bg-darkbg border border-bordergold shrink-0"></div>'}
            <div class="flex-1"><b class="text-white text-sm">${esc(r.name || '؟')}</b>${r.phone ? `<div class="text-gray-400 font-mono" dir="ltr">${esc(r.phone)}</div>` : ''}${r.specialty ? `<div class="text-gray-400">${esc(stSpecialtyLabel(r.specialty))}</div>` : ''}${r.email ? `<div class="text-gray-500 font-mono text-[10px]" dir="ltr">${esc(r.email)}</div>` : ''}</div>
          </div>
          <div class="flex gap-2">
            ${r.idFront ? `<button onclick="stViewPhoto('${k}','front')" class="flex-1 py-2 rounded-xl bg-darkbg border border-bordergold text-gray-200 font-bold">البطاقة - وش</button>` : ''}
            ${r.idBack ? `<button onclick="stViewPhoto('${k}','back')" class="flex-1 py-2 rounded-xl bg-darkbg border border-bordergold text-gray-200 font-bold">البطاقة - ضهر</button>` : ''}
          </div>
          ${linkedBid
          ? `<div class="bg-amber-900/20 border border-amber-700/40 rounded-xl p-2 text-amber-300 text-[11px]">الموظف ده اتضاف بالفعل، بس صور البطاقة لسه ما اتحفظتش.</div><div class="flex gap-2"><button onclick="stCompleteId('${k}')" class="flex-1 py-2.5 rounded-xl bg-gold text-black font-black">إكمال حفظ صور البطاقة</button><button onclick="stReject('${k}')" class="py-2.5 px-4 rounded-xl border border-red-800/60 text-red-300 font-bold">تجاهل</button></div>`
          : `<div class="flex gap-2"><button onclick="stApprove('${k}')" class="flex-1 py-2.5 rounded-xl bg-gold text-black font-black">اعتماد كموظف</button><button onclick="stReject('${k}')" class="py-2.5 px-4 rounded-xl border border-red-800/60 text-red-300 font-bold">رفض</button></div>`
        }
        </div>`; }).join('') : ''}
    `;
    if (!box) {
        box = document.createElement('div'); box.id = 'st-signups-root'; box.className = 'space-y-3 mb-4';
        root.insertBefore(box, root.firstChild);
    }
    box.innerHTML = html;
    try { stQrShow(); } catch (e) { }
}
// ---------- لما تعتمد طلب: بيحفظ صورة الموظف العادية على بياناته (زي أي صورة موظف)، وصور البطاقة في مسار منفصل تماماً (staff_ids_s) محصور على حسابك بس ومش بيتزامن مع الـ JSON الكبير بتاع الصالون ولا بيتبعت لأي متابع أو صفحة عامة. بنسجل ربط بين الطلب والموظف فور إنشاءه (علشان لو حفظ صور البطاقة فشل، نقدر نكمله من غير ما نعمل موظف جديد تاني بالغلط)، وبنمسح الطلب بس بعد ما تتأكد إن صور البطاقة اتحفظت فعلاً. كمان بيتعمل للموظف حساب دخول تلقائي (موجود في staffself.js) عشان يقدر يسجل حضوره وانصرافه ويشوف قبضه وسلفه. ----------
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
                if (pend.photo && !nb.photo) { nb.photo = pend.photo; }
                if (pend.specialty && !nb.specialty) { nb.specialty = pend.specialty; }
                const links = stLinks(); links[pend.key] = nb.id; saveState();
                try { if (typeof spLinkEmployee === 'function') spLinkEmployee(nb, pend.employeeUid, pend.specialty); } catch (e) { }
                const uid = stUid(), p = stPath();
                if (uid && db && (pend.idFront || pend.idBack)) {
                    const rec = { at: Date.now() }; if (pend.idFront) rec.front = pend.idFront; if (pend.idBack) rec.back = pend.idBack;
                    db.ref('staff_ids_s/' + uid + '/' + nb.id).set(rec).then(() => {
                        nb.idDoc = 1; saveState();
                        if (p && pend.key) db.ref(p + '/' + pend.key).remove().catch(() => { });
                        const ls = stLinks(); if (ls[pend.key]) { delete ls[pend.key]; saveState(); }
                    }).catch(() => { showToast('اتضاف الموظف، بس حصلت مشكلة في حفظ صور البطاقة. هتلاقي زر "إكمال حفظ صور البطاقة" جنب نفس الطلب تحت', 'error'); });
                } else if (p && pend.key) {
                    db.ref(p + '/' + pend.key).remove().catch(() => { });
                    const ls = stLinks(); if (ls[pend.key]) { delete ls[pend.key]; saveState(); }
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
    (appState.barbers || []).forEach(b => {
        if (!b || !b.idDoc) return;
        const editBtn = document.querySelector(`#barbers-manage-grid [onclick="openBarberModal('${b.id}')"]`); if (!editBtn) return;
        const row = editBtn.parentElement; if (!row || row.querySelector('.st-id-btn')) return;
        const mk = (which, label) => { const bt = document.createElement('button'); bt.className = 'st-id-btn px-3 py-1.5 rounded-xl border border-bordergold bg-darkbg hover:border-gold text-xs font-bold text-gray-300'; bt.textContent = label; bt.onclick = () => stViewStoredId(b.id, which); return bt; };
        row.appendChild(mk('front', 'بطاقة - وش'));
        row.appendChild(mk('back', 'بطاقة - ضهر'));
    });
}
(function () {
    const r = window.renderBarbersManage; if (typeof r !== 'function') return;
    window.renderBarbersManage = renderBarbersManage = function () { const out = r.apply(this, arguments); try { stRender(); } catch (e) { } try { stInjectIdButtons(); } catch (e) { } return out; };
})();
