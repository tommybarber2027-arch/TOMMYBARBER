// ===================== المرحلة 2: نسخة احتياطية على الجهاز (فولدر يختاره الصالون مرة واحدة) =====================
// <الفولدر>/invoices/<سنة-شهر>/<رقم الفاتورة>.json  (كل فاتورة لوحدها، بتتكتب أول ما تتحفظ أو تتعدل)
// <الفولدر>/daily/salon-<تاريخ>.json              (نسخة كاملة، بتتحدّث لحد 30 دقيقة تقريباً، وبنحتفظ بآخر 30 يوم)
// بتشتغل على كروم/إيدج على الكمبيوتر. الموبايل والمتصفحات التانية: هتتغطى في تطبيق الموبايل (المرحلة 3)
const LB = { dir: null, state: 'off', last: 0, n: 0, err: '', timer: null, busy: false, fullAt: 0, map: null };
const lbSupported = () => typeof window.showDirectoryPicker === 'function' && !!window.indexedDB;
const lbIdb = () => new Promise((res, rej) => { const r = indexedDB.open('tb_localbk', 1); r.onupgradeneeded = () => r.result.createObjectStore('h'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const lbGet = async k => { const d = await lbIdb(); return new Promise(res => { const q = d.transaction('h').objectStore('h').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }); };
const lbPut = async (k, v) => { const d = await lbIdb(); return new Promise((res, rej) => { const t = d.transaction('h', 'readwrite'); t.objectStore('h').put(v, k); t.oncomplete = res; t.onerror = () => rej(t.error); }); };
const lbDel = async k => { const d = await lbIdb(); return new Promise(res => { const t = d.transaction('h', 'readwrite'); t.objectStore('h').delete(k); t.oncomplete = res; }); };
const lbKey = () => 'dir';
// ===== جسر التطبيق (كمبيوتر Electron / موبايل Capacitor): الكتابة في فولدر من غير أي إذن أو اختيار =====
const lbNativeKind = () => window.tbNative ? 'desktop' : (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem ? 'mobile' : '');
const LBN = {
    desktop: {
        label: async () => (await window.tbNative.dir()) || '',
        write: (p, t) => window.tbNative.write(p, t),
        list: async p => window.tbNative.list(p),
        remove: p => window.tbNative.remove(p),
        pick: async () => window.tbNative.pick()
    },
    mobile: {
        dirs: ['DOCUMENTS', 'EXTERNAL', 'DATA'], cur: null,
        label: async () => 'Documents/SalonBackup',
        write: async function (p, t) {
            const F = window.Capacitor.Plugins.Filesystem, tryDirs = this.cur ? [this.cur] : this.dirs; let err;
            for (const d of tryDirs) { try { await F.writeFile({ path: 'SalonBackup/' + p, data: t, directory: d, encoding: 'utf8', recursive: true }); this.cur = d; return; } catch (e) { err = e; try { await F.requestPermissions(); } catch (e2) { } } }
            throw err;
        },
        list: async function (p) { try { const r = await window.Capacitor.Plugins.Filesystem.readdir({ path: 'SalonBackup/' + p, directory: this.cur || 'DOCUMENTS' }); return (r.files || []).map(f => (f.name || f)); } catch (e) { return []; } },
        remove: async function (p) { await window.Capacitor.Plugins.Filesystem.deleteFile({ path: 'SalonBackup/' + p, directory: this.cur || 'DOCUMENTS' }); },
        pick: async () => null
    }
};
class NativeDir {
    constructor(kind, path, name) { this.k = LBN[kind]; this.kind = kind; this.path = path || ''; this.name = name || ''; }
    _j(n) { return (this.path ? this.path + '/' : '') + n; }
    async getDirectoryHandle(n) { return new NativeDir(this.kind, this._j(n), n); }
    async getFileHandle(n) { const me = this; return { createWritable: async () => { let buf = ''; return { write: async t => { buf = t; }, close: async () => { await me.k.write(me._j(n), buf); } }; } }; }
    async removeEntry(n) { await this.k.remove(this._j(n)); }
    async *entries() { for (const n of await this.k.list(this.path)) yield [n, {}]; }
    async queryPermission() { return 'granted'; }
}
async function lbNativeInit() {
    const kind = lbNativeKind(); if (!kind) return false;
    LB.native = kind; LB.dir = new NativeDir(kind, '', await LBN[kind].label()); LB.state = 'on'; lbSoon(true); return true;
}
async function lbNativePick() {
    if (LB.native !== 'desktop') return; const r = await LBN.desktop.pick(); if (r) { LB.dir = new NativeDir('desktop', '', r); LB.map = null; lbSoon(true); lbRender(); showToast('اتغيّر فولدر النسخ الاحتياطي ✓'); }
}

async function lbPerm(h, ask) {
    try { let p = await h.queryPermission({ mode: 'readwrite' }); if (p === 'granted') return true; if (!ask) return false; p = await h.requestPermission({ mode: 'readwrite' }); return p === 'granted'; } catch (e) { return false; }
}
async function lbSub(dir, path) { let d = dir; for (const p of path.split('/').filter(Boolean)) d = await d.getDirectoryHandle(p, { create: true }); return d; }
async function lbWrite(dir, path, text) {
    const parts = path.split('/'), name = parts.pop(), d = await lbSub(dir, parts.join('/')), f = await d.getFileHandle(name, { create: true }), w = await f.createWritable();
    await w.write(text); await w.close();
}
async function lbInit() {   // بيرجّع الفولدر المحفوظ (لو الإذن لسه ساري)
    try { if (await lbNativeInit()) return; } catch (e) { LB.err = String(e && e.message || e); }
    if (!lbSupported()) { LB.state = 'unsupported'; return; }
    try {
        const h = await lbGet(lbKey()); if (!h) { LB.state = 'off'; return; }
        LB.dir = h; LB.state = (await lbPerm(h, false)) ? 'on' : 'needperm';
        if (LB.state === 'needperm') document.addEventListener('click', lbReask, { once: true });   // أول لمسة في الجلسة تفعّل الإذن
        else lbSoon();
    } catch (e) { LB.state = 'off'; }
}
async function lbReask() { if (LB.state !== 'needperm' || !LB.dir) return; if (await lbPerm(LB.dir, true)) { LB.state = 'on'; lbSoon(); lbRender(); } else { LB.state = 'needperm'; lbRender(); } }
async function lbPick() {
    if (!lbSupported()) return showToast('المتصفح ده مش بيدعم اختيار فولدر. استخدم كروم أو إيدج على الكمبيوتر', 'error');
    try {
        const h = await window.showDirectoryPicker({ mode: 'readwrite', id: 'salon-backup' });
        if (!(await lbPerm(h, true))) return showToast('محتاج تسمح بالكتابة في الفولدر', 'error');
        await lbPut(lbKey(), h); LB.dir = h; LB.state = 'on'; LB.map = null; LB.err = '';
        try { await lbWrite(h, 'README.txt', 'نسخة احتياطية تلقائية من برنامج الصالون.\ninvoices: كل فاتورة في ملف.\ndaily: نسخة كاملة يومية.\nماتمسحش الفولدر ده.'); } catch (e) { }
        showToast('اتربط الفولدر: ' + h.name + ' ✓'); lbSoon(true); lbRender();
    } catch (e) { if (e && e.name !== 'AbortError') showToast('تعذر الوصول للفولدر', 'error'); }
}
async function lbStop() { await lbDel(lbKey()); LB.dir = null; LB.state = 'off'; lbRender(); showToast('اتفصل الفولدر (الملفات اللي فيه فضلت زي ما هي)'); }
const lbHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h + ':' + s.length; };
function lbSoon(all) { clearTimeout(LB.timer); LB.timer = setTimeout(() => lbRun(!!all), all ? 300 : 2500); }
async function lbRun(force) {
    if (LB.busy || LB.state !== 'on' || !LB.dir) return;
    // جهاز جديد/متمسح لسه ماسحبش بيانات الصالون: اللي عنده بيانات افتراضية فاضية، ولو كتبناها هتمسح نسخة النهارده الحقيقية من الفولدر. نستنى لحد ما ياخد بيانات السحابة
    if (startedVirgin || (typeof neverPulled === 'function' && neverPulled())) { clearTimeout(LB.timer); LB.timer = setTimeout(() => lbRun(force), 15000); return; }
    LB.busy = true;
    try {
        if (!(await lbPerm(LB.dir, false))) { LB.state = 'needperm'; document.addEventListener('click', lbReask, { once: true }); return; }
        const uid = 'dev';
        if (!LB.map) { try { LB.map = JSON.parse(localStorage.getItem('tb_lbk_map_' + uid) || '{}'); } catch (e) { LB.map = {}; } }
        let n = 0;
        for (const i of (appState.invoices || [])) {
            if (!i || i.id === undefined) continue; const k = String(i.id), j = JSON.stringify(i), h = lbHash(j);
            if (LB.map[k] === h) continue;
            await lbWrite(LB.dir, 'invoices/' + String(i.date || 'x').slice(0, 7) + '/' + k + '.json', j); LB.map[k] = h; n++;
        }
        if (n) { try { localStorage.setItem('tb_lbk_map_' + uid, JSON.stringify(LB.map)); } catch (e) { } }
        const now = Date.now();
        if (force || n || now - LB.fullAt > 30 * 60000) {
            if (force || now - LB.fullAt > 30 * 60000) {
                const day = localISO(new Date(now - BIZ_SHIFT)); await lbWrite(LB.dir, 'daily/salon-' + day + '.json', JSON.stringify(appState)); LB.fullAt = now;
                const names = []; for await (const [nm] of (await lbSub(LB.dir, 'daily')).entries()) if (/^salon-\d{4}-\d{2}-\d{2}\.json$/.test(nm)) names.push(nm);
                names.sort(); const dd = await lbSub(LB.dir, 'daily'); for (const nm of names.slice(0, Math.max(0, names.length - 30))) await dd.removeEntry(nm);
            }
        }
        LB.n += n; LB.last = Date.now(); LB.err = '';
    } catch (e) { LB.err = String(e && e.message || e); console.warn('localbk', e); } finally { LB.busy = false; lbRender(); }
}
function lbRender() {
    const host = byId('set-p-backup'); if (!host) return; let c = byId('lb-card');
    if (!c) { c = document.createElement('div'); c.id = 'lb-card'; c.className = 'bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs mt-3'; host.appendChild(c); }
    const I = 'px-3 py-2 rounded-xl border border-bordergold text-gray-200 font-bold text-xs';
    let st;
    if (LB.native) st = `<p class="text-emerald-300">شغّالة تلقائي ✓ بدون أي إذن</p><p class="text-gray-300">المكان: <b dir="ltr">${esc(LB.dir ? LB.dir.name : '')}</b></p><p class="text-gray-400">${LB.last ? 'آخر كتابة: ' + new Date(LB.last).toLocaleTimeString() + ' • فواتير اتكتبت في الجلسة دي: ' + LB.n : 'جاري الكتابة...'}</p>${LB.err ? '<p class="text-red-300">خطأ: ' + esc(LB.err) + '</p>' : ''}<div class="flex gap-2 flex-wrap"><button onclick="lbSoon(true)" class="${I}">اكتب كل شيء دلوقتي</button>${LB.native === 'desktop' ? `<button onclick="lbNativePick()" class="${I} bg-gold text-black">غيّر الفولدر</button>` : ''}</div>`;
    else if (LB.state === 'unsupported') st = '<p class="text-amber-300 leading-relaxed">المتصفح ده مش بيدعم ده. افتح البرنامج من <b>كروم أو إيدج على الكمبيوتر</b>. (على الموبايل هتشتغل في التطبيق.)</p>';
    else if (LB.state === 'off') st = `<p class="text-gray-400">مش متفعّلة. اختار فولدر (مثلاً على فلاشة أو هارد تاني) مرة واحدة، وبعدها كل فاتورة بتتحفظ فيه لوحدها.</p><button onclick="lbPick()" class="${I} bg-gold text-black">اختار الفولدر</button>`;
    else if (LB.state === 'needperm') st = `<p class="text-amber-300 leading-relaxed">الفولدر: <b>${esc(LB.dir ? LB.dir.name : '')}</b>. المتصفح محتاج تأكيد الإذن في كل جلسة، دوس أي مكان في البرنامج أو الزر ده.</p><button onclick="lbReask()" class="${I}">فعّل الإذن</button>`;
    else st = `<p class="text-emerald-300">شغّالة ✓ الفولدر: <b>${esc(LB.dir ? LB.dir.name : '')}</b></p><p class="text-gray-400">${LB.last ? 'آخر كتابة: ' + new Date(LB.last).toLocaleTimeString() + ' • فواتير اتكتبت في الجلسة دي: ' + LB.n : 'جاري الكتابة...'}</p>${LB.err ? '<p class="text-red-300">خطأ: ' + esc(LB.err) + '</p>' : ''}<div class="flex gap-2 flex-wrap"><button onclick="lbSoon(true)" class="${I}">اكتب كل شيء دلوقتي</button><button onclick="lbPick()" class="${I}">غيّر الفولدر</button><button onclick="lbStop()" class="${I}">افصل</button></div>`;
    c.innerHTML = `<h3 class="text-sm font-black text-gold">💾 نسخة على الجهاز (فولدر)</h3>${st}`;
}
(function () {
    const ss = window.saveState; window.saveState = saveState = function () { const r = ss.apply(this, arguments); try { if (!arguments[0] && LB.state === 'on') lbSoon(); } catch (e) { } return r; };
    const sp = window.showSettingsPanel; if (typeof sp === 'function') window.showSettingsPanel = showSettingsPanel = function (id) { const r = sp.apply(this, arguments); if (id === 'backup') lbRender(); return r; };
    setTimeout(lbInit, 3000);
})();
