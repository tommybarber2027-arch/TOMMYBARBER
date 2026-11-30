// ===================== طرق الدفع: كاش، إنستا باي، فودافون كاش، فيزا (أيقونات + باركود الدفع) =====================
const PM_KEYS = ['cash', 'instapay', 'vodafone', 'card'];
const PM_SVG = {
    cash: `<svg viewBox="0 0 48 48" width="100%" height="100%"><defs><linearGradient id="pg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#047857"/></linearGradient></defs><circle cx="24" cy="24" r="24" fill="url(#pg1)"/><rect x="9" y="15" width="30" height="18" rx="3" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="24" cy="24" r="4.6" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="13.500" cy="24" r="1.400" fill="#fff"/><circle cx="34.500" cy="24" r="1.400" fill="#fff"/></svg>`,
    instapay: `<svg viewBox="0 0 48 48" width="100%" height="100%"><defs><linearGradient id="pg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#db2777"/></linearGradient></defs><circle cx="24" cy="24" r="24" fill="url(#pg2)"/><path d="M26.500 8 14 26h8.500l-2 14L34 21h-8.500z" fill="#fff"/></svg>`,
    vodafone: `<svg viewBox="0 0 48 48" width="100%" height="100%"><circle cx="24" cy="24" r="24" fill="#e60000"/><circle cx="24" cy="24" r="13" fill="#fff"/><path d="M26.800 15.500c-4.600-.4-8.400 2.800-8.400 7.200 0 4.400 3.400 7.800 7.800 7.800 3.700 0 6.600-2.400 7.300-5.800-1.600 1.800-3.700 2.600-5.900 2.400-3.100-.3-5-2.700-4.700-5.500.2-2.600 1.800-4.600 3.900-6.100z" fill="#e60000"/></svg>`,
    card: `<svg viewBox="0 0 48 48" width="100%" height="100%"><defs><linearGradient id="pg4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b82f6"/><stop offset="1" stop-color="#1e3a8a"/></linearGradient></defs><circle cx="24" cy="24" r="24" fill="url(#pg4)"/><rect x="8" y="14" width="32" height="20" rx="3.500" fill="#fff" opacity=".95"/><rect x="8" y="18.500" width="32" height="4" fill="#1e3a8a"/><text x="24" y="31.500" text-anchor="middle" font-family="Arial" font-weight="900" font-style="italic" font-size="7.500" fill="#1e3a8a">VISA</text></svg>`
};
const pmNorm = k => k === 'visa' ? 'instapay' : k === 'wallet' ? 'vodafone' : (PM_KEYS.includes(k) ? k : 'cash');
const pmIcon = (k, s) => `<span style="display:inline-block;width:${s || 22}px;height:${s || 22}px;vertical-align:middle;flex:0 0 auto">${PM_SVG[pmNorm(k)]}</span>`;
const pmBadge = k => `<span class="inline-flex items-center gap-1.5">${pmIcon(k, 18)}<span>${PAYLBL[k] || k}</span></span>`;
function pmInfo(k) { const p = (appState.payInfo = appState.payInfo || {}), si = appState.salonInfo || {}, def = si.phone || ''; return k === 'instapay' ? { num: (p.instapay && p.instapay.num) || def, link: (p.instapay && p.instapay.link) || '' } : { num: (p.vodafone && p.vodafone.num) || def, link: '' }; }
// تحويل بيانات قديمة مرة واحدة: visa(كان بيمثل إنستا باي) -> instapay ، wallet -> vodafone
function pmMigrate() {
    if (!appState || appState.payMig === 2) return; const f = k => k === 'visa' ? 'instapay' : k === 'wallet' ? 'vodafone' : k;
    (appState.invoices || []).forEach(i => { if (i.paymentMethod) i.paymentMethod = f(i.paymentMethod); });
    (appState.bookings || []).forEach(b => (b.pays || []).forEach(p => { if (p.method) p.method = f(p.method); }));
    if (typeof currentDraft !== 'undefined' && currentDraft && currentDraft.paymentMethod) currentDraft.paymentMethod = f(currentDraft.paymentMethod);
    appState.payMig = 2; try { saveState(); } catch (e) { }
}
function pmRenderGrid() {
    const g = document.getElementById('pay-grid'); if (!g) return; const cur = pmNorm(currentDraft.paymentMethod);
    g.innerHTML = PM_KEYS.map(k => `<button type="button" onclick="setPaymentMethod('${k}')" class="pm-b ${cur === k ? 'on' : ''}"><span class="pm-ic">${PM_SVG[k]}</span><span class="pm-l">${PAYLBL[k]}</span></button>`).join('');
    let x = document.getElementById('pay-extra'); if (!x) { x = document.createElement('div'); x.id = 'pay-extra'; g.parentNode.insertBefore(x, g.nextSibling); }
    x.innerHTML = cur === 'instapay' || cur === 'vodafone' ? `<div class="flex gap-2"><button type="button" onclick="pmQrDlg('${cur}')" class="flex-1 py-2 rounded-xl border border-gold text-gold text-xs font-black" style="background:#1b1608">📲 باركود / رقم الدفع</button>${currentUser?.permissions?.settings ? `<button type="button" onclick="pmCfgDlg()" class="px-3 rounded-xl border border-bordergold text-gray-300 text-xs">⚙</button>` : ''}</div>` : cur === 'card' ? '<div class="text-[11px] text-gray-400 text-center">الدفع بالفيزا: بيتسجل في البرنامج بس.</div>' : '';
}
function pmQrDlg(k, amt) {
    k = pmNorm(k); const i = pmInfo(k); amt = amt != null ? amt : (() => { try { const sub = currentDraft.items.reduce((s, x) => s + x.price * x.qty, 0); return Math.max(0, sub - (Number(currentDraft.discount) || 0)); } catch (e) { return 0; } })();
    const text = i.link || i.num; if (!text) { showToast('اكتب رقم الدفع الأول من ⚙', 'error'); pmCfgDlg(); return; }
    document.getElementById('pm-box')?.remove(); const d = document.createElement('div'); d.id = 'pm-box'; d.style.cssText = 'position:fixed;inset:0;z-index:170;background:rgba(0,0,0,.88);display:flex;align-items:center;justify-content:center;padding:16px';
    d.innerHTML = `<div style="background:#12100c;border:1px solid #d4af37;border-radius:22px;padding:20px;max-width:340px;width:100%;text-align:center"><div style="display:flex;align-items:center;justify-content:center;gap:10px;color:#fff;font-weight:900;font-size:18px">${pmIcon(k, 34)} ${PAYLBL[k]}</div>${amt ? `<div style="color:#d4af37;font-weight:900;font-size:26px;margin:8px 0 0">${fmt(amt)} ج.م</div>` : ''}<div id="pm-qr" style="background:#fff;border-radius:16px;padding:12px;margin:12px auto;width:max-content"></div><div dir="ltr" style="color:#fff;font-weight:900;font-size:20px;letter-spacing:1px">${esc(i.num)}</div><div style="color:#9b9582;font-size:12px;margin:4px 0 12px">${i.link ? 'امسح الباركود من تطبيق إنستا باي' : 'حوّل على الرقم ده'}</div><div style="display:flex;gap:8px"><button id="pm-cp" style="flex:1;background:#d4af37;color:#000;font-weight:900;border-radius:12px;padding:10px">نسخ الرقم</button><button onclick="document.getElementById('pm-box').remove()" style="flex:1;border:1px solid #57534e;color:#e7e5e4;border-radius:12px;padding:10px;font-weight:700">إغلاق</button></div></div>`;
    document.body.appendChild(d); try { const c = qrCanvas(text, 220); document.getElementById('pm-qr').appendChild(c); } catch (e) { document.getElementById('pm-qr').textContent = 'تعذر رسم الباركود'; }
    document.getElementById('pm-cp').onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(i.num) : Promise.reject()).then(() => showToast('تم نسخ الرقم'), () => showToast(i.num)); };
}
function pmCfgDlg() {
    const a = pmInfo('instapay'), v = pmInfo('vodafone'), inp = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white';
    askBox('أرقام الدفع والباركود', `<div class="space-y-2 text-xs"><p class="text-gray-400 leading-relaxed">الأرقام دي بتظهر في باركود الدفع. لو معاك رابط دفع إنستا باي (من التطبيق ← استلام فلوس ← مشاركة)، حطه والباركود هيفتح الدفع مباشرة.</p><div><label class="block text-gray-400 mb-1">رقم إنستا باي</label><input id="pc-ia" dir="ltr" class="${inp}" value="${esc(a.num)}"></div><div><label class="block text-gray-400 mb-1">رابط دفع إنستا باي (اختياري)</label><input id="pc-il" dir="ltr" class="${inp}" value="${esc(a.link)}" placeholder="https://ipn.eg/..."></div><div><label class="block text-gray-400 mb-1">رقم فودافون كاش</label><input id="pc-vf" dir="ltr" class="${inp}" value="${esc(v.num)}"></div></div>`, () => {
        const p = (appState.payInfo = appState.payInfo || {}), il = byId('pc-il').value.trim(); if (il && !/^https?:\/\//i.test(il)) { showToast('الرابط لازم يبدأ بـ https://', 'error'); return false; }
        p.instapay = { num: byId('pc-ia').value.trim(), link: il }; p.vodafone = { num: byId('pc-vf').value.trim() }; saveState(); pmRenderGrid(); showToast('تم الحفظ');
    }, 'حفظ');
}
(function () {
    const ra = window.renderAll; if (typeof ra === 'function') window.renderAll = renderAll = function () { try { pmMigrate(); } catch (e) { console.error(e); } const r = ra.apply(this, arguments); try { pmRenderGrid(); } catch (e) { } return r; };
    const sp = window.setPaymentMethod; window.setPaymentMethod = setPaymentMethod = function (m) { currentDraft.paymentMethod = m; renderInvoicePanel(); try { pmRenderGrid(); } catch (e) { } };
    const rp = window.renderInvoicePanel; if (typeof rp === 'function') window.renderInvoicePanel = renderInvoicePanel = function () { const r = rp.apply(this, arguments); try { pmRenderGrid(); } catch (e) { } return r; };
    const ri = window.renderInvoicesTable; if (typeof ri === 'function') { const w = window.renderInvoicesTable; window.renderInvoicesTable = renderInvoicesTable = function () { const r = w.apply(this, arguments); try { document.querySelectorAll('#invoices-table-body tr').forEach(tr => { const id = Number(tr.firstElementChild && tr.firstElementChild.textContent), inv = appState.invoices.find(x => x.id === id), td = tr.children[4]; if (inv && td && !td.querySelector('.pm-t')) td.innerHTML = `<span class="pm-t">${pmBadge(pmNorm(inv.paymentMethod))}</span>`; }); } catch (e) { } return r; }; }
})();
