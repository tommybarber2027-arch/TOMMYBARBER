// نظام الكراسي: صالون صغير بيشغّل كراسيه بنفسه ومعاه مساعدين. كل فاتورة بتتسجل على كرسي، والشغل والعمولة لمين اشتغل عليه.
let curChair = null;
function chList() { return (appState.chairs = Array.isArray(appState.chairs) ? appState.chairs : []); }
function chStaff() { return appState.barbers.filter(b => !b.hidden && (isPerf(b) || b.role === 'assistant')); }   // الكرسي ممكن يبقى عليه مصفف أو مساعد
const chWho = b => b ? b.name + (isPerf(b) ? '' : ' (' + roleLabel(b.role) + ')') : 'بدون';
function chById(id) { return chList().find(c => c.id === id); }
function chCommit() { saveState(); try { renderBarbersManage(); renderPOS(); } catch (e) { } }
function chToggle(on) {
    appState.chairMode = !!on;
    if (on && !chList().length) { const w = (chStaff()[0] || {}).id || ''; for (let i = 1; i <= 3; i++) chList().push({ id: 'ch' + Date.now() + i, name: 'كرسي ' + i, workerId: w }); }
    if (!on) curChair = null; chCommit();
}
function chAdd() { chList().push({ id: 'ch' + Date.now(), name: 'كرسي ' + (chList().length + 1), workerId: (chStaff()[0] || {}).id || '' }); chCommit(); }
function chDel(id) { appState.chairs = chList().filter(c => c.id !== id); if (curChair === id) curChair = null; chCommit(); }
function chName(id, v) { const c = chById(id); if (c && v.trim()) { c.name = v.trim(); saveState(); try { renderPOS(); } catch (e) { } } }
function chWorker(id, v) {
    const c = chById(id); if (!c) return; c.workerId = v; saveState();
    if (curChair === id && v) selectBarber(v); else { try { renderPOS(); renderBarbersManage(); } catch (e) { } }
}
function chPick(id) { curChair = curChair === id ? null : id; const c = chById(id); if (curChair && c && c.workerId && c.workerId !== selectedBarberId) selectBarber(c.workerId); else renderPOS(); }
function chCard() {
    const on = !!appState.chairMode, opts = sel => '<option value="">— بدون —</option>' + chStaff().map(b => `<option value="${b.id}" ${b.id === sel ? 'selected' : ''}>${esc(chWho(b))}</option>`).join('');
    return `<div id="chair-card" class="bg-darkbg border border-bordergold rounded-2xl p-4 mb-4 text-xs space-y-3">
<div class="flex items-center justify-between gap-3"><div><h4 class="font-black text-white text-sm">🪑 نظام الكراسي</h4><p class="text-[11px] text-gray-400 mt-0.5">للصالون الصغير اللي صاحبه بيشتغل ومعاه مساعدين. كل فاتورة بتتسجل على كرسي، وتختار مين اللي شغال عليه.</p></div>
<label class="flex items-center gap-2 font-bold text-gold shrink-0"><input type="checkbox" ${on ? 'checked' : ''} onchange="chToggle(this.checked)"> تفعيل</label></div>
${on ? chList().map(c => `<div class="flex items-center gap-2"><input value="${esc(c.name)}" onchange="chName('${c.id}',this.value)" class="bg-panelbg border border-bordergold rounded-lg px-2 py-1.5 text-white w-28"><span class="text-gray-400">عليه:</span><select onchange="chWorker('${c.id}',this.value)" class="bg-panelbg border border-bordergold rounded-lg px-2 py-1.5 text-white flex-1 min-w-0">${opts(c.workerId)}</select><button onclick="chDel('${c.id}')" class="text-red-400 px-2" title="حذف">✕</button></div>`).join('') + `<button onclick="chAdd()" class="px-3 py-1.5 rounded-lg border border-gold text-gold font-black">+ كرسي جديد</button><p class="text-[11px] text-gray-500">المساعد أو المصفف اللي بتحطه على الكرسي بيتحسب له الشغل والعمولة. تقدر تغيره في أي وقت، حتى من شاشة البيع وقت قفل الفاتورة. المساعد بتضيفه من هنا في الفريق (باختيار وظيفة بتحسب شغل).</p>` : ''}</div>`;
}
(function () {
    const rb = window.renderBarbersManage; if (typeof rb === 'function') window.renderBarbersManage = renderBarbersManage = function () {
        const r = rb.apply(this, arguments);
        try { const g = document.getElementById('barbers-manage-grid'); if (g) { document.getElementById('chair-card')?.remove(); g.insertAdjacentHTML('beforebegin', chCard()); } } catch (e) { console.error(e); } return r;
    };
    const rp = window.renderPOS; if (typeof rp === 'function') window.renderPOS = renderPOS = function () {
        const r = rp.apply(this, arguments);
        try {
            const g = document.getElementById('pos-barbers-grid'); if (!g) return r; document.getElementById('chair-row')?.remove();
            if (!appState.chairMode || !chList().length) return r;
            const nm = id => chWho(appState.barbers.find(b => b.id === id));
            const h = `<div id="chair-row" style="margin-bottom:10px"><div style="color:#9b9582;font-size:11px;margin-bottom:6px">🪑 الكرسي</div><div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px">${chList().map(c => `<button type="button" onclick="chPick('${c.id}')" style="flex:0 0 auto;padding:6px 12px;border-radius:12px;font-size:12px;font-weight:800;border:1px solid ${curChair === c.id ? '#d4af37' : 'rgba(212,175,55,.3)'};background:${curChair === c.id ? '#2a220c' : '#0f0d09'};color:${curChair === c.id ? '#e8c355' : '#ddd'}">${esc(c.name)}<span style="display:block;font-size:10px;font-weight:600;color:#9b9582">${esc(nm(c.workerId))}</span></button>`).join('')}</div>${curChair && chById(curChair) ? `<div style="display:flex;align-items:center;gap:6px;margin-top:6px;font-size:11px;color:#9b9582">مين شغال على ${esc(chById(curChair).name)}؟ <select onchange="chWorker('${curChair}',this.value)" style="background:#0f0d09;border:1px solid rgba(212,175,55,.35);color:#e8c355;border-radius:8px;padding:3px 6px">${chStaff().map(b => `<option value="${b.id}" ${b.id === chById(curChair).workerId ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></div>` : ''}</div>`;
            g.insertAdjacentHTML('beforebegin', h);
        } catch (e) { console.error(e); } return r;
    };
    const si = window.saveInvoice; if (typeof si === 'function') window.saveInvoice = saveInvoice = function () {
        const before = appState.invoices.length ? appState.invoices[0].id : 0, ch = appState.chairMode && curChair ? chById(curChair) : null, edit = typeof editingInvoiceId !== 'undefined' && editingInvoiceId;
        const r = si.apply(this, arguments);
        try { const n = appState.invoices[0]; if (ch && !edit && n && n.id !== before) { n.chairId = ch.id; n.chairName = ch.name; saveState(); } } catch (e) { }
        return r;
    };
    const ri = window.renderInvoicesTable; if (typeof ri === 'function') window.renderInvoicesTable = renderInvoicesTable = function () {
        const r = ri.apply(this, arguments);
        try { document.querySelectorAll('#invoices-table-body tr').forEach(tr => { const c = tr.firstElementChild; if (!c || c.querySelector('.ch-t')) return; const inv = appState.invoices.find(i => i.id === Number(c.textContent)); if (inv && inv.chairName) c.insertAdjacentHTML('beforeend', `<div class="ch-t" style="font-size:10px;color:#9b9582">🪑 ${esc(inv.chairName)}</div>`); }); } catch (e) { } return r;
    };
})();

(function () { const cl = window.completeLogin; if (typeof cl === 'function') window.completeLogin = completeLogin = function () { const r = cl.apply(this, arguments); setTimeout(() => { try { installBanner(); } catch (e) { } }, 1500); return r; }; })();
