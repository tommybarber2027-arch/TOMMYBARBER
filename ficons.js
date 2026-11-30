// مكتبة أيقونات Fingo: أيقونة مرسومة لكل خدمة + وجوه كرتونية للحلاقين بدل الأيقونات الافتراضية
const FI_S = 'stroke="#E8C660" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"', FI_F = 'fill="rgba(232,198,96,.16)"', FI_G = 'fill="#E8C660"';
const FI_SVG = {
    hair: `<path ${FI_F} ${FI_S} d="M8 44C4 22 18 8 34 8c14 0 24 9 22 26-2-7-7-11-14-11-9 0-19 4-26 21z"/><path ${FI_S} fill="none" d="M18 30c4-8 12-13 22-12M14 38c5-9 14-15 26-14M26 12c6-1 12 1 17 5"/><path ${FI_G} d="M52 44l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>`,
    beard: `<path ${FI_F} ${FI_S} d="M8 12c-1 28 8 44 24 44s25-16 24-44c-4 12-10 16-24 16S12 24 8 12z"/><path ${FI_S} fill="none" d="M22 38c6 3 14 3 20 0M24 46c5 2 11 2 16 0M26 33c3-2 9-2 12 0M14 24c1 8 3 14 6 19M50 24c-1 8-3 14-6 19"/>`,
    mustache: `<path ${FI_F} ${FI_S} d="M6 36c8-12 20-10 26-2 6-8 18-10 26 2-8-2-14 2-26 4-12-2-18-6-26-4z"/><path ${FI_S} fill="none" d="M32 34v6"/>`,
    brow: `<path ${FI_F} ${FI_S} d="M6 38C18 24 46 24 58 38 46 52 18 52 6 38z"/><circle ${FI_G} cx="32" cy="38" r="6"/><circle fill="#0b0a07" cx="32" cy="38" r="2.4"/><path ${FI_S} fill="none" d="M12 30l-4-6M20 25l-2-7M32 22v-8M44 25l2-7M52 30l4-6"/><path ${FI_S} fill="none" d="M10 58c10-6 34-6 44 0"/>`,
    skin: `<ellipse ${FI_F} ${FI_S} cx="30" cy="36" rx="16" ry="19"/><path ${FI_S} fill="none" d="M23 36c0 0 2 3 5 0M33 36c0 0 2 3 5 0M26 45c3 3 7 3 10 0"/><path ${FI_G} d="M52 8l2.4 5.6L60 16l-5.6 2.4L52 24l-2.4-5.6L44 16l5.6-2.4z"/><path ${FI_G} d="M10 8l1.6 3.6L15 13l-3.4 1.4L10 18l-1.6-3.6L5 13l3.4-1.4z"/>`,
    razor: `<path ${FI_F} ${FI_S} d="M8 40l30-24 6 8-30 24z"/><path ${FI_S} fill="none" d="M38 16l6 8M14 42l4 4"/><rect ${FI_F} ${FI_S} x="42" y="30" width="16" height="9" rx="4" transform="rotate(40 50 34)"/><circle ${FI_G} cx="12" cy="52" r="1.6"/><circle ${FI_G} cx="20" cy="56" r="1.2"/>`,
    kid: `<path ${FI_F} ${FI_S} d="M18 26C16 12 26 8 32 8s16 4 14 18c-3-5-8-7-14-7s-11 2-14 7z"/><circle ${FI_S} fill="none" cx="32" cy="36" r="14"/><circle ${FI_S} ${FI_F} cx="17" cy="36" r="3.4"/><circle ${FI_S} ${FI_F} cx="47" cy="36" r="3.4"/><circle ${FI_G} cx="27" cy="35" r="1.8"/><circle ${FI_G} cx="37" cy="35" r="1.8"/><path ${FI_S} fill="none" d="M27 42c3 3 7 3 10 0"/><path ${FI_S} fill="none" d="M28 8c-2-4 2-6 4-4"/>`,
    color: `<path ${FI_F} ${FI_S} d="M30 6S14 26 14 38a16 16 0 0 0 32 0C46 26 30 6 30 6z"/><path ${FI_S} fill="none" d="M22 40a8 8 0 0 0 8 8"/><rect ${FI_F} ${FI_S} x="44" y="8" width="8" height="22" rx="3" transform="rotate(30 48 19)"/><path ${FI_S} fill="none" d="M44 34l8 14"/>`,
    wash: `<path ${FI_F} ${FI_S} d="M10 22a22 14 0 0 1 44 0z"/><path ${FI_S} fill="none" d="M32 8V4M54 22h4M6 22h4"/><path ${FI_G} d="M18 32c0 3-3 5-3 8a3 3 0 0 0 6 0c0-3-3-5-3-8zM32 32c0 3-3 5-3 8a3 3 0 0 0 6 0c0-3-3-5-3-8zM46 32c0 3-3 5-3 8a3 3 0 0 0 6 0c0-3-3-5-3-8zM25 46c0 3-3 5-3 8a3 3 0 0 0 6 0c0-3-3-5-3-8zM39 46c0 3-3 5-3 8a3 3 0 0 0 6 0c0-3-3-5-3-8z"/>`,
    dryer: `<path ${FI_F} ${FI_S} d="M8 18h26l14 7v12l-14 7H8z"/><path ${FI_F} ${FI_S} d="M20 44l-4 16h12l4-16"/><path ${FI_S} fill="none" d="M54 24h6M56 31h6M54 38h6M14 24v14"/>`,
    iron: `<path ${FI_F} ${FI_S} d="M18 6h10l-2 38H18zM36 6h10l-2 38H36z" transform="rotate(8 32 30)"/><circle ${FI_F} ${FI_S} cx="30" cy="50" r="6"/><path ${FI_S} fill="none" d="M30 56v6M50 14c4 4 4 10 0 14"/>`,
    curl: `<path ${FI_S} fill="none" d="M46 12C34 4 16 12 20 26c4 12 24 10 22-2s-16-8-14 0"/><path ${FI_S} fill="none" d="M20 44c-6 6 0 14 8 14s12-6 8-12"/><path ${FI_G} d="M52 40l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>`,
    wavy: `<path ${FI_S} fill="none" d="M6 18q7-10 13 0t13 0 13 0 13 0M6 32q7-10 13 0t13 0 13 0 13 0M6 46q7-10 13 0t13 0 13 0 13 0"/>`,
    oil: `<rect ${FI_F} ${FI_S} x="22" y="22" width="20" height="34" rx="6"/><path ${FI_F} ${FI_S} d="M26 22v-8a6 6 0 0 1 12 0v8M32 8V4"/><path ${FI_G} d="M32 32c0 4-4 6-4 10a4 4 0 0 0 8 0c0-4-4-6-4-10z"/>`,
    hairloss: `<path ${FI_S} fill="none" d="M10 22a22 14 0 0 1 44 0"/><path ${FI_S} fill="none" d="M18 24c-4 8 4 12 0 20M32 24c-4 8 4 12 0 20M46 24c-4 8 4 12 0 20"/><path ${FI_G} d="M18 52c0 3-3 4-3 7a3 3 0 0 0 6 0c0-3-3-4-3-7zM32 54c0 3-3 4-3 6a3 3 0 0 0 6 0c0-2-3-3-3-6zM46 52c0 3-3 4-3 7a3 3 0 0 0 6 0c0-3-3-4-3-7z"/>`,
    smooth: `<path ${FI_S} fill="none" d="M14 6c-2 18 2 34-2 52M26 6c-2 18 2 34 0 52M38 6c2 18-2 34 0 52M50 6c2 18-2 34 2 52"/><path ${FI_G} d="M32 20l2.4 5.6L40 28l-5.6 2.4L32 36l-2.4-5.6L24 28l5.6-2.4z"/>`,
    dye: `<path ${FI_F} ${FI_S} d="M6 34h40a20 20 0 0 1-40 0z"/><path ${FI_F} ${FI_S} d="M30 28L52 6l6 6-22 22z"/><path ${FI_S} fill="none" d="M52 6l6 6M14 44h24"/>`,
    scrub: `<rect ${FI_F} ${FI_S} x="12" y="28" width="40" height="26" rx="6"/><rect ${FI_F} ${FI_S} x="10" y="18" width="44" height="10" rx="4"/><circle ${FI_G} cx="22" cy="42" r="1.8"/><circle ${FI_G} cx="32" cy="46" r="1.8"/><circle ${FI_G} cx="42" cy="40" r="1.8"/><path ${FI_S} fill="none" d="M44 14l8-8"/>`,
    foot: `<path ${FI_F} ${FI_S} d="M26 8c8 0 10 10 10 18s6 14 4 26c-1 8-18 10-20 0-2-12 3-16 3-26S20 8 26 8z"/><circle ${FI_G} cx="42" cy="12" r="3"/><circle ${FI_G} cx="50" cy="18" r="2.6"/><circle ${FI_G} cx="54" cy="26" r="2.2"/>`,
    scissors: `<circle ${FI_F} ${FI_S} cx="16" cy="46" r="8"/><circle ${FI_F} ${FI_S} cx="30" cy="52" r="8"/><path ${FI_S} fill="none" d="M21 40L54 8M33 45L12 10"/><path ${FI_S} fill="none" d="M44 40h14M44 46h14M44 52h14"/>`,
    comb: `<rect ${FI_F} ${FI_S} x="6" y="20" width="52" height="14" rx="4"/><path ${FI_S} fill="none" d="M12 34v10M20 34v10M28 34v10M36 34v10M44 34v10M52 34v10"/>`,
    cafe: `<path ${FI_F} ${FI_S} d="M12 26h30v12a12 12 0 0 1-12 12h-6a12 12 0 0 1-12-12z"/><path ${FI_S} fill="none" d="M42 30h4a6 6 0 0 1 0 12h-6M8 56h38M22 8c-3 4 3 6 0 10M32 8c-3 4 3 6 0 10"/>`,
    bottle: `<rect ${FI_F} ${FI_S} x="22" y="4" width="12" height="8" rx="2"/><path ${FI_F} ${FI_S} d="M20 14h16l4 8v30a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V22z"/><path ${FI_S} fill="none" d="M20 32h16M20 40h16"/>`,
    sparkle: `<path ${FI_F} ${FI_S} d="M32 6l6 18 18 6-18 6-6 18-6-18-18-6 18-6z"/><path ${FI_G} d="M52 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>`,
    crown: `<path ${FI_F} ${FI_S} d="M8 46L6 18l16 14L32 10l10 22 16-14-2 28z"/><path ${FI_S} fill="none" d="M8 54h48"/>`,
    hand: `<path ${FI_F} ${FI_S} d="M18 30V14a3.5 3.5 0 0 1 7 0v12V10a3.5 3.5 0 0 1 7 0v16V12a3.5 3.5 0 0 1 7 0v18l6-8a3.5 3.5 0 0 1 6 4l-8 22c-2 6-8 10-14 10-8 0-15-6-15-14V30a3.5 3.5 0 0 1 8 0z"/>`
};
function fiKey(name, kind, icon) {
    const n = String(name || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
    const has = (...a) => a.some(w => n.includes(w));
    if (kind === 'product') return has('قهو', 'شاي', 'نسكاف', 'عصير', 'مشروب', 'كافيه', 'مياه', 'ميه', 'كوفي', 'coffee', 'tea') ? 'cafe' : 'bottle';
    if (has('منتج', 'منتجات')) return 'bottle';
    if (has('عريس', 'بكدج', 'باكدج', 'vip', 'ملكي')) return 'crown';
    if (has('اطفال', 'طفل', 'كيدز', 'kid')) return 'kid';
    if (has('مكواه', 'مكوه', 'مكواة', 'iron')) return 'iron';
    if (has('استشوار', 'سشوار', 'dryer')) return 'dryer';
    if (has('كيرلي', 'curl')) return 'curl';
    if (has('ويفي', 'wavy', 'تمويج', 'موجات')) return 'wavy';
    if (has('اسكراب', 'تقشير', 'scrub')) return 'scrub';
    if (has('قشره', 'تساقط', 'صلع', 'زراعه', 'فراغات')) return 'hairloss';
    if (has('حمام زيت', 'زيت', 'كولاجين', 'oil')) return 'oil';
    if (has('بروتين', 'فرد', 'كيراتين', 'تنعيم', 'بوتوكس', 'smooth')) return 'smooth';
    if (has('صبغ', 'لون', 'هاي لايت', 'خصل', 'ميش', 'بلياج', 'color', 'dye')) return 'dye';
    if (has('بشره', 'ماسك', 'فيشيال', 'هيدرو', 'وجه', 'كلين', 'اوكسجين', 'skin', 'facial')) return 'skin';
    if (has('بديكير', 'pedi') && !has('مانيكير')) return 'foot';
    if (has('مانيكير', 'اظافر', 'ايد', 'مساج', 'تدليك', 'mani')) return 'hand';
    if (has('دقن', 'لحي', 'beard')) return has('تحديد', 'شفره', 'موس') && !has('حلاقه دقن') ? 'razor' : 'beard';
    if (has('شنب', 'mustache')) return 'mustache';
    if (has('رموش', 'حاجب', 'حواجب', 'خيط', 'ليزر', 'brow', 'lash')) return 'brow';
    if (has('قهو', 'شاي', 'نسكاف', 'عصير', 'مشروب', 'كافيه', 'كوفي', 'ينسون', 'مياه', 'ميه', 'مشروبات', 'coffee', 'tea', 'cafe')) return 'cafe';
    if (has('غسيل', 'غسل', 'حمام', 'استحمام', 'wash')) return 'wash';
    if (has('تحديد', 'موس', 'شفره', 'shave')) return 'razor';
    if (has('تصفيف', 'ستايل', 'تسريح', 'جل')) return 'comb';
    if (has('عنايه', 'تجديد', 'علاج')) return 'sparkle';
    if (has('شعر', 'قص', 'راس', 'حلاقه', 'cut', 'hair')) return 'hair';
    return 'scissors';
}
function fiSvg(key, s) { return `<svg viewBox="0 0 64 64" width="${s}" height="${s}" class="fi-ic" aria-hidden="true">${FI_SVG[key] || FI_SVG.scissors}</svg>`; }
function fiTile(name, kind, s) { return `<span class="fi-tile" style="width:${s}px;height:${s}px">${fiSvg(fiKey(name, kind), Math.round(s * .66))}</span>`; }

// وجوه الحلاقين الكرتونية
const FI_SKIN = ['#F2C9A0', '#E0A878', '#C68A5E', '#A9714A'], FI_HAIR = ['#1b1511', '#3a2a1c', '#0d0d0d', '#5a4028'], FI_SHIRT = ['#2b2b2b', '#e9e4d6', '#1c2a3a', '#3a1f1f'];
function fiHash(s) { let h = 0; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
function fiAvatar(id, role, s) {
    const h = fiHash(id), sk = FI_SKIN[h % 4], hr = FI_HAIR[(h >> 3) % 4], sh = FI_SHIRT[(h >> 5) % 4], hs = (h >> 7) % 4, bd = (h >> 9) % 3, gl = (h >> 11) % 3 === 0, assist = role && role !== 'barber';
    const hair = [`<path d="M17 30C14 12 26 6 32 6s18 6 15 24c-2-6-5-9-8-10-6 2-14 2-18 0-3 1-6 4-8 10z" fill="${hr}"/>`, `<path d="M17 28C15 10 28 4 36 7c8 2 12 10 11 21-3-7-9-11-15-11s-12 4-15 11z" fill="${hr}"/><path d="M20 14c6-5 16-6 24 0" stroke="#ffffff22" stroke-width="2" fill="none"/>`, `<path d="M17 28c-2-14 6-22 15-22s17 8 15 22c-3-4-6-6-9-7-4 2-8 2-12 0-3 1-6 3-9 7z" fill="${hr}"/><rect x="26" y="3" width="12" height="7" rx="3.5" fill="${hr}"/>`, `<path d="M18 26c0-12 6-18 14-18s14 6 14 18c-3-5-8-8-14-8s-11 3-14 8z" fill="${hr}"/>`][hs];
    const beard = [``, `<path d="M18 36c0 12 8 18 14 18s14-6 14-18c-3 5-6 7-14 7s-11-2-14-7z" fill="${hr}"/><path d="M27 41c3 1.6 7 1.6 10 0" stroke="${sk}" stroke-width="2" fill="none" stroke-linecap="round"/>`, `<path d="M19 38c1 8 6 12 13 12s12-4 13-12c-3 2-6 3-13 3s-10-1-13-3z" fill="${hr}" opacity=".85"/><path d="M25 42c4-3 10-3 14 0c-4 2-10 2-14 0z" fill="${hr}"/>`][bd];
    const cap = assist ? `<path d="M16 22c0-10 7-15 16-15s16 5 16 15z" fill="#e8c660"/><rect x="14" y="21" width="36" height="4" rx="2" fill="#b8942f"/>` : '';
    const glass = gl ? `<g fill="none" stroke="#e8c660" stroke-width="1.8"><rect x="21" y="29" width="9" height="7" rx="3"/><rect x="34" y="29" width="9" height="7" rx="3"/><path d="M30 32h4"/></g>` : '';
    return `<svg viewBox="0 0 64 64" width="${s}" height="${s}" class="fi-av"><defs><linearGradient id="g${h}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2312"/><stop offset="1" stop-color="#0d0b07"/></linearGradient></defs><rect width="64" height="64" fill="url(#g${h})"/><path d="M8 64c0-12 10-17 24-17s24 5 24 17z" fill="${sh}"/><path d="M26 47l6 8 6-8z" fill="${sk}"/><rect x="27" y="40" width="10" height="9" fill="${sk}"/><ellipse cx="32" cy="32" rx="14" ry="16" fill="${sk}"/><ellipse cx="18" cy="33" rx="2.6" ry="4" fill="${sk}"/><ellipse cx="46" cy="33" rx="2.6" ry="4" fill="${sk}"/>${hair}${cap}<circle cx="26.5" cy="33" r="1.7" fill="#1a1a1a"/><circle cx="37.5" cy="33" r="1.7" fill="#1a1a1a"/><path d="M23 29c2-1.5 5-1.5 7 0M34 29c2-1.5 5-1.5 7 0" stroke="${hr}" stroke-width="1.8" fill="none" stroke-linecap="round"/>${beard}<path d="M28 42c2.5 2 5.5 2 8 0" stroke="${bd ? '#f0e6d0' : '#8a4a3a'}" stroke-width="1.8" fill="none" stroke-linecap="round"/>${glass}</svg>`;
}
(function () {
    const tile = (circ, html, s, rad) => { circ.classList.add('fi-wrap'); circ.style.cssText = `padding:0;overflow:hidden;width:${s}px;height:${s}px;border-radius:${rad}px;border:1px solid rgba(232,198,96,.45)`; circ.innerHTML = html; };
    const rp = window.renderPOS; if (typeof rp === 'function') window.renderPOS = renderPOS = function () {
        const r = rp.apply(this, arguments);
        try {
            const g = document.getElementById('pos-barbers-grid'); if (g) [...g.querySelectorAll('button[onclick^="selectBarber"]')].forEach(btn => { const id = (btn.getAttribute('onclick').match(/'([^']+)'/) || [])[1], b = appState.barbers.find(x => x.id === id), circ = btn.querySelector('div.rounded-full'); if (b && circ && !b.photo && !circ.querySelector('img')) tile(circ, fiAvatar(b.id, b.role, 54), 54, 16); });
            
        } catch (e) { console.error(e); } return r;
    };
    const rc = window.renderPOSCatalog; if (typeof rc === 'function') window.renderPOSCatalog = renderPOSCatalog = function () {
        const r = rc.apply(this, arguments);
        try { const cg = document.getElementById('pos-categories-grid'); if (cg) [...cg.querySelectorAll('button[onclick^="selectCategory"]')].forEach(btn => { const id = (btn.getAttribute('onclick').match(/'([^']+)'/) || [])[1], c = appState.categories.find(x => x.id === id), circ = btn.querySelector('div.rounded-full'); if (c && circ && !c.photo) tile(circ, fiTile(c.name, '', 44), 54, 16); }); const it = document.getElementById('pos-items-grid'); if (it) [...it.querySelectorAll('button[onclick^="addServiceToDraft"]')].forEach(btn => { const id = (btn.getAttribute('onclick').match(/'([^']+)'/) || [])[1], o = appState.catalog.find(x => x.id === id) || (typeof prodById === 'function' ? prodById(id) : null), circ = btn.querySelector('div.rounded-full'); if (o && circ && !o.photo && !circ.querySelector('img')) tile(circ, fiTile(o.name, o.kind || (appState.catalog.some(x => x.id === id) ? '' : 'product'), 48), 56, 16); }); } catch (e) { }
        return r;
    };
    const rb = window.renderBarbersManage; if (typeof rb === 'function') window.renderBarbersManage = renderBarbersManage = function () {
        const r = rb.apply(this, arguments);
        try { [...document.querySelectorAll('#barbers-manage-grid h3')].forEach(h => { const nm = h.childNodes[0] && h.childNodes[0].textContent.trim(), b = appState.barbers.find(x => x.name === nm), circ = h.closest('.flex.items-center.gap-3') && h.closest('.flex.items-center.gap-3').querySelector('div.rounded-full'); if (b && circ && !b.photo && !circ.querySelector('img')) tile(circ, fiAvatar(b.id, b.role, 52), 52, 16); }); } catch (e) { }
        return r;
    };
})();
