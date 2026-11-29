        // ===================== EXTRAS: شريط الحجوزات + تنبيهات الحجوزات =====================
        // appState.footBar = {enabled,speed:'slow'|'normal'|'fast',days} : شريط متحرك بيفكّر بالعملاء الحاجزين (النهارده وبكرة...). مفيش أرقام ولا جمل ثابتة.
        // appState.alerts  = {enabled,onOpen,hourBefore,lead}
        const FOOT_DEFAULT = { enabled: true, speed: 'normal', days: 2 };
        const fbCfg = () => { const c = appState.footBar = appState.footBar || JSON.parse(JSON.stringify(FOOT_DEFAULT)); if (!appState.footV3) { appState.footV3 = true; delete c.contactOn; delete c.contactLabel; delete c.contactPhone; delete c.items; if (c.days === undefined) c.days = 2; } return c; };
        const alCfg = () => (appState.alerts = appState.alerts || { enabled: true, onOpen: true, hourBefore: true, lead: 60 });
        let fbIdx = 0, fbAnim = null, fbLast = '';
        const FB_SPEED = { slow: 38, normal: 70, fast: 120 };
        const fbIso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        function fbDayLabel(iso) {
            const t = getTodayISO(); if (iso === t) return 'النهارده';
            const d = new Date(t + 'T00:00:00'); d.setDate(d.getDate() + 1); if (iso === fbIso(d)) return 'بكرة';
            const x = new Date(iso + 'T00:00:00'); return 'يوم ' + x.toLocaleDateString('ar-EG', { weekday: 'long' }) + ' ' + iso.slice(8, 10) + '/' + iso.slice(5, 7);
        }
        // نصوص الشريط: كل حجز جاي (النهارده لحد عدد الأيام المحدد) بصيغة "تذكير: فلان حاجز بكرة الساعة كذا"
        function fbItems() {
            if (!currentUser || !currentUser.permissions || !currentUser.permissions.bookings) return [];
            const c = fbCfg(), days = Math.min(14, Math.max(1, Number(c.days) || 2)), today = getTodayISO(), e = new Date(today + 'T00:00:00'); e.setDate(e.getDate() + days - 1);
            const last = fbIso(e), now = Date.now();
            return (appState.bookings || []).filter(b => bkActive(b) && b.date >= today && b.date <= last && !(b.date === today && bkStartMs(b) < now - 30 * 60000))
                .sort((x, y) => bkStartMs(x) - bkStartMs(y))
                .map(b => `تذكير: ${b.clientName} حاجز ${fbDayLabel(b.date)} الساعة ${bkTime12(b.time)}${b.barberName ? ' مع ' + b.barberName : ''}`);
        }
        function renderFootBar(force) {
            const bar = document.getElementById('foot-bar'); if (!bar) return;
            const c = fbCfg(), items = c.enabled ? fbItems() : [], sig = JSON.stringify([c.enabled, c.speed, items]);
            if (!force && sig === fbLast) return; fbLast = sig;
            if (fbAnim) { try { fbAnim.cancel(); } catch (e) { } fbAnim = null; }
            document.documentElement.classList.toggle('has-foot', !!items.length);
            if (!items.length) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
            bar.classList.remove('hidden'); bar._items = items;
            bar.innerHTML = `<div class="fb-contact"><span>🔔 حجوزات جاية</span></div><div class="fb-track"><span id="fb-text"></span></div>`;
            fbIdx = 0; fbNext();
        }
        function fbNext() {
            const bar = document.getElementById('foot-bar'), el = document.getElementById('fb-text'), tr = el && el.parentElement; if (!bar || !el || !fbCfg().enabled) return;
            const items = bar._items || []; if (!items.length) { el.textContent = ''; return; }
            el.textContent = items[fbIdx % items.length]; fbIdx++;
            const w = el.offsetWidth, tw = tr.clientWidth, pps = FB_SPEED[fbCfg().speed] || 70;
            if (fbAnim) { try { fbAnim.cancel(); } catch (e) { } }
            fbAnim = el.animate([{ transform: `translateX(${tw}px)` }, { transform: `translateX(${-w}px)` }], { duration: Math.max(3000, (w + tw) / pps * 1000), easing: 'linear' });
            fbAnim.onfinish = fbNext;
        }
        function fbSet(k, v) { fbCfg()[k] = v; saveState(); renderFootBar(); }
        setInterval(() => { try { renderFootBar(); } catch (e) { } }, 60000);
        const IC_BELL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>', IC_ALERT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
        function alSet(k, v) { alCfg()[k] = v; saveState(); }
        function renderExtrasSettings() {
            const root = document.getElementById('set-p-extras'); if (!root) return;
            if (!currentUser?.permissions?.settings) { root.innerHTML = ''; return; }
            const c = fbCfg(), a = alCfg(), inp = 'w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-white', card = 'bg-panelbg border border-bordergold rounded-2xl p-4 space-y-3 text-xs', chk = (on, fn, txt) => `<label class="flex items-center gap-2 text-gray-100"><input type="checkbox" ${on ? 'checked' : ''} onchange="${fn}" class="accent-gold w-4 h-4"> ${txt}</label>`;
            root.innerHTML = `<div class="space-y-3 max-w-2xl">
              <div class="${card}"><div class="flex items-center gap-2"><span class="ic-fx">${IC_BELL}</span><h3 class="text-sm font-black text-gold">شريط الحجوزات</h3></div>
                <p class="text-gray-400 leading-relaxed">شريط متحرك تحت الشاشة بيفكّرك بالعملاء الحاجزين، مثلاً: "تذكير: أحمد حاجز بكرة الساعة 5:00 م". بيظهر بس لو في حجوزات جاية، ولمن عنده صلاحية الحجوزات.</p>${chk(c.enabled, "fbSet('enabled',this.checked)", 'تشغيل الشريط')}
                <div class="grid grid-cols-2 gap-2"><div><label class="block text-gray-400 mb-1">سرعة الحركة</label><select onchange="fbSet('speed',this.value)" class="${inp}"><option value="slow" ${c.speed === 'slow' ? 'selected' : ''}>بطيئة</option><option value="normal" ${c.speed === 'normal' ? 'selected' : ''}>متوسطة</option><option value="fast" ${c.speed === 'fast' ? 'selected' : ''}>سريعة</option></select></div>
                <div><label class="block text-gray-400 mb-1">يعرض حجوزات كام يوم</label><input type="number" min="1" max="14" value="${Number(c.days) || 2}" onchange="fbSet('days',Math.min(14,Math.max(1,Number(this.value)||2)))" class="${inp}"></div></div></div>
              <div class="${card}"><div class="flex items-center gap-2"><span class="ic-fx">${IC_ALERT}</span><h3 class="text-sm font-black text-gold">تنبيهات الحجوزات (نوافذ منبثقة)</h3></div>${chk(a.enabled, "alSet('enabled',this.checked)", 'تشغيل التنبيهات')}${chk(a.onOpen, "alSet('onOpen',this.checked)", 'تنبيه حجوزات النهارده أول ما أفتح البرنامج')}${chk(a.hourBefore, "alSet('hourBefore',this.checked)", 'تنبيه قبل كل ميعاد')}
                <div><label class="block text-gray-400 mb-1">قبل الميعاد بـ (دقيقة)</label><input type="number" min="5" max="240" value="${a.lead}" onchange="alSet('lead',Number(this.value)||60)" class="${inp}" style="max-width:120px"></div>
                <p class="text-gray-500 leading-relaxed">التنبيهات بتشتغل طول ما البرنامج مفتوح على الجهاز ومسجّل دخول بمستخدم عنده صلاحية الحجوزات.</p></div></div>`;
        }
        // ---------- تنبيهات الحجوزات ----------
        function bkStartMs(b) { const [h, m] = String(b.time || '12:00').split(':').map(Number), d = new Date(b.date + 'T00:00:00'); d.setHours(h, m, 0, 0); if (h < 12) d.setDate(d.getDate() + 1); return d.getTime(); }
        const alToday = () => (appState.bookings || []).filter(b => bkActive(b) && b.date === getTodayISO()).sort((a, b) => bkStartMs(a) - bkStartMs(b));
        function alCard(html, id) {
            let st = document.getElementById('al-stack'); if (!st) { st = document.createElement('div'); st.id = 'al-stack'; document.body.appendChild(st); }
            const d = document.createElement('div'); d.className = 'al-card'; if (id) d.dataset.id = id;
            d.innerHTML = `<button class="al-x" aria-label="إغلاق">×</button>${html}`; d.querySelector('.al-x').onclick = () => d.remove(); st.appendChild(d);
        }
        function alBeep() { try { const C = window.AudioContext || window.webkitAudioContext, x = new C(), o = x.createOscillator(), g = x.createGain(); o.connect(g); g.connect(x.destination); o.frequency.value = 880; g.gain.value = .08; o.start(); setTimeout(() => { o.stop(); x.close(); }, 350); } catch (e) { } }
        function alOnLogin() {
            const a = alCfg(); if (!a.enabled || !a.onOpen || !currentUser?.permissions?.bookings) return;
            const list = alToday(); if (!list.length) return;
            alCard(`<b class="text-gold">حجوزات النهارده (${list.length})</b>` + list.map(b => `<div class="al-row"><b>${esc(b.clientName)}</b> • ${bkTime12(b.time)} • ${esc(b.barberName || '-')}${b.status === 'انتظار' ? ' <span class="text-amber-300">(انتظار)</span>' : ''}</div>`).join(''), 'today');
        }
        function alTick() {
            const a = alCfg(); if (!a.enabled || !a.hourBefore || !currentUser?.permissions?.bookings) return;
            let seen = {}; try { seen = JSON.parse(localStorage.getItem('tb_alerted') || '{}'); } catch (e) { }
            const now = Date.now(), lead = Number(a.lead) || 60; let ch = false;
            alToday().forEach(b => {
                const k = b.id + '|' + b.date + '|' + b.time, mins = (bkStartMs(b) - now) / 60000;
                if (mins <= lead && mins > -15 && !seen[k]) {
                    seen[k] = now; ch = true;
                    const txt = mins >= 2 ? `ميعاده كمان ${Math.round(mins) >= 55 && lead === 60 ? 'ساعة' : Math.round(mins) + ' دقيقة'}` : 'ميعاده دلوقتي';
                    alCard(`<b class="text-gold">تنبيه حجز</b><div class="al-row">العميل <b>${esc(b.clientName)}</b> ${txt} مع الحلاق <b>${esc(b.barberName || '-')}</b> (${bkTime12(b.time)})</div>`, k); alBeep();
                }
            });
            if (ch) { Object.keys(seen).forEach(k => { if (now - seen[k] > 2 * 864e5) delete seen[k]; }); try { localStorage.setItem('tb_alerted', JSON.stringify(seen)); } catch (e) { } }
        }
        setInterval(() => { try { alTick(); } catch (e) { } }, 30000);
