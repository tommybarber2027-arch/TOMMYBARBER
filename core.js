        const firebaseConfig = {
            apiKey: "AIzaSyD3NFgHKlVKJbZ4_tBaYQbreDOTdK6QI3I",
            authDomain: "tommy-barber.firebaseapp.com",
            databaseURL: "https://tommy-barber-default-rtdb.firebaseio.com",
            projectId: "tommy-barber",
            storageBucket: "tommy-barber.firebasestorage.app",
            messagingSenderId: "401586383604",
            appId: "1:401586383604:web:f3da40e6960cbe86c44ca1",
            measurementId: "G-MQCJCNVDJQ"
        };

        let db = null, cloudRef = null, isApplyingRemote = false, startedVirgin = false, cloudSynced = false;
        let usbFileHandle = null;

        const STORAGE_KEY = 'tommy_barber_exact_clone_v7_local';
        const localISO = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
        const BIZ_SHIFT = 5 * 3600000;
        const getTodayISO = () => localISO(new Date(Date.now() - BIZ_SHIFT));
        let payrollMonth = getTodayISO().slice(0, 7);
        const toMin = t => { const [h, m] = String(t || '').split(':').map(Number); return isNaN(h) ? null : h * 60 + (m || 0); };
        const diffFromShift = (shift, t24) => { const a = toMin(shift), b = toMin(t24); return a == null || b == null ? 0 : b - a; };
        const graceOf = st => (st && st.graceMinutes != null ? Number(st.graceMinutes) : 15);
        const earlyGraceOf = st => (st && st.earlyGraceMinutes != null ? Number(st.earlyGraceMinutes) : 30);
        const chargeMin = (late, st) => { const g = graceOf(st); if (late <= g) return 0; return appState.salonInfo.lateMode === 'excess' ? late - g : late; };
        const chargeEarly = (early, st) => { const g = earlyGraceOf(st); if (early <= g) return 0; return appState.salonInfo.lateMode === 'excess' ? early - g : early; };
        // الضعف اللي بيتحسب بيه خصم تأخير/غياب "من غير إذن" — افتراضي 2× زي ما طلب صاحب الصالون، وقابل للتعديل من الإعدادات
        const lateMult = () => Number(appState.salonInfo && appState.salonInfo.lateMultiplier) || 2;
        const absentMult = () => Number(appState.salonInfo && appState.salonInfo.absentMultiplier) || 2;
        // مصدر واحد لحساب مبلغ خصم التأخير (دقايق التأخير بعد السماح × سعر الساعة × مضاعف التأخير) — مستخدم في كل مكان بيتحسب فيه
        const lateDeductionAmount = (chargeMinutes, lateHourRate) => Math.round((Number(chargeMinutes) || 0) / 60 * (Number(lateHourRate) || 0) * lateMult());
        function stampOut(rec, st, t24) { rec.checkOut24 = t24; const e = st && st.shiftEnd ? toMin(st.shiftEnd) - toMin(t24) : 0; rec.earlyMinutes = e > 0 ? e : 0; }
        function lateBadge(rec, st) {
            const d = rec.diffMin != null ? rec.diffMin : (rec.lateMinutes || 0), late = Math.max(0, d), g = graceOf(st);
            const B = (c, t) => `<span class="block mt-1 px-2 py-0.5 rounded-lg border text-[11px] font-black ${c}">${t}</span>`;
            if (d < 0) return B('bg-sky-950/50 border-sky-800 text-sky-300', 'جه بدري ' + fmtDur(-d));
            if (late === 0) return B('bg-emerald-950/60 border-emerald-800 text-emerald-300', 'في الميعاد');
            if (late <= g) return B('bg-amber-950/50 border-amber-800 text-amber-300', 'متأخر ' + fmtDur(late) + ' (جوه السماح - بدون خصم)');
            return B('bg-red-950/60 border-red-800 text-red-300', 'متأخر ' + fmtDur(late) + (appState.salonInfo.lateDeduct === 'auto' ? ' - هيتخصم' : ' - بعد السماح (بيتسجل بس)'));
        }
        const invFactor = inv => (inv.subtotal > 0 && inv.total != null ? inv.total / inv.subtotal : 1);
        const get24TimeStr = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
        const formatTime12 = (timeStr) => {
            if (!timeStr) return '';
            if (timeStr.includes('ص') || timeStr.includes('م')) return timeStr;
            const [hStr, mStr] = timeStr.split(':');
            let h = parseInt(hStr, 10);
            if (isNaN(h)) return timeStr;
            const suffix = h >= 12 ? 'م' : 'ص';
            h = h % 12 || 12;
            return `${String(h).padStart(2, '0')}:${mStr} ${suffix}`;
        };
        const getTimeStr = () => formatTime12(get24TimeStr());
        const fmt = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
        const DEFAULT_ROLES = [
            {id:'owner',label:'صاحب الصالون',perf:true},
            {id:'barber',label:'مصفف شعر',perf:true},
            {id:'assistant',label:'مساعد'},
            {id:'skincare',label:'أخصائي بشرة وتنظيف بشرة',perf:true},
            {id:'nails',label:'أخصائي مانيكير وبديكير',perf:true},
            {id:'cleaner',label:'عامل أرضية'},
            {id:'cafe',label:'عامل كافيه'},
            {id:'cashier',label:'كاشير'},
            {id:'manager',label:'مدير'}
        ];
        const roles = () => {
            const a = appState.roles; if (!(a && a.length)) return DEFAULT_ROLES;
            if (appState.rolesV3 !== 4) {   // مرة واحدة: الأدوار بقت "مصفف شعر" و"مساعد" (من غير كلمة حلاق/صنايعي)، وإزالة النسخ المكررة
                a.forEach(r => { if (!r) return; if (r.id === 'barber') r.label = 'مصفف شعر'; else if (r.id === 'assistant') r.label = 'مساعد'; });
                const dup = a.filter(r => r && (r.id === 'stylist' || r.id === 'stylist_asst')).map(r => r.id);
                if (dup.length) { (appState.barbers || []).forEach(b => { if (b.role === 'stylist') b.role = 'barber'; else if (b.role === 'stylist_asst') b.role = 'assistant'; }); appState.roles = a.filter(r => !r || (r.id !== 'stylist' && r.id !== 'stylist_asst')); }
                appState.rolesV3 = 4; return appState.roles;
            }
            if (appState.rolesOwner !== 1) { if (!a.some(r => r && r.id === 'owner')) a.unshift({ id: 'owner', label: 'صاحب الصالون', perf: true }); appState.rolesOwner = 1; }   // مرة واحدة: إضافة وظيفة «صاحب الصالون»
            return a;
        };
        const roleLabel = r => (roles().find(x => x.id === r) || { label: 'مصفف شعر' }).label;
        const isPerf = b => { const r = roles().find(x => x.id === (b.role || 'barber')) || {}; return r.id === 'owner' ? b.works !== false : !!r.perf; };   // صاحب الصالون: بيشتغل بس لو مفعّل «بيشتغل بنفسه»
        const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
        const CARE_CATEGORIES = ['cat_skin', 'cat_haircare', 'cat_beard', 'cat_dyes', 'cat_scrub', 'cat_smooth'];
        const isCareCat = id => CARE_CATEGORIES.includes(id) || /بشرة|عناية|بديكير|مانيكير|صبغ|اسكراب|تنعيم|دقن/.test((appState.categories.find(c => c.id === id) || {}).name || '');

        // خدمات جاهزة إضافية (من قوائم أسعار صالونات حقيقية): بتتحط للصالونات الجديدة، وزرار «أضف الخدمات الجاهزة» بيضيف الناقص بس
        const READY_CATS = [
            { id: 'cat_pkg', name: 'باكدجات وعروض', icon: 'fa-gift' },
            { id: 'cat_face', name: 'العناية بالوجه (حمام زيت / شمع / بخار)', icon: 'fa-face-smile' },
            { id: 'cat_laser', name: 'خدمات الليزر', icon: 'fa-bolt' }
        ];
        const READY_SVCS = [
            { id: 'r1', category: 'cat_cut', name: 'شعر ودقن', price: 200, icon: 'fa-scissors' },
            { id: 'r3', category: 'cat_pkg', name: 'شعر + دقن + حمام كريم + سيشوار', price: 200, icon: 'fa-gift' },
            { id: 'r4', category: 'cat_pkg', name: 'طفل + حمام كريم + سيشوار', price: 100, icon: 'fa-child' },
            { id: 'r5', category: 'cat_pkg', name: 'عرض 1: حلاقة شعر ودقن + صنفرة + حمام زيت + بخار للوجه', price: 150, icon: 'fa-gift' },
            { id: 'r6', category: 'cat_pkg', name: 'عرض 2: شعر ودقن + حمام زيت + شمع + صنفرة + بخار + استشوار', price: 200, icon: 'fa-gift' },
            { id: 'r7', category: 'cat_pkg', name: 'عرض 3: شعر ودقن + حمام زيت + شمع + تنظيف بشرة + ويفي', price: 250, icon: 'fa-gift' },
            { id: 'r8', category: 'cat_pkg', name: 'عرض 4: شعر ودقن + حمام زيت + شمع + تنظيف بشرة + استشوار + صبغة', price: 300, icon: 'fa-gift' },
            { id: 'r9', category: 'cat_haircare', name: 'جلسة كافيار للشعر', price: 400, icon: 'fa-droplet' },
            { id: 'r10', category: 'cat_haircare', name: 'إزالة القشرة بالليزر', price: 100, icon: 'fa-bolt' },
            { id: 'r11', category: 'cat_dyes', name: 'صبغة شعر', price: 150, icon: 'fa-mortar-pestle' },
            { id: 'r12', category: 'cat_dyes', name: 'صبغة شعر ودقن', price: 200, icon: 'fa-mortar-pestle' },
            { id: 'r13', category: 'cat_face', name: 'حمام زيت', price: 80, icon: 'fa-droplet' },
            { id: 'r14', category: 'cat_face', name: 'شمع', price: 50, icon: 'fa-fire' },
            { id: 'r15', category: 'cat_face', name: 'صنفرة', price: 50, icon: 'fa-hand-sparkles' },
            { id: 'r16', category: 'cat_face', name: 'بخار للوجه', price: 50, icon: 'fa-cloud' },
            { id: 'r17', category: 'cat_skin', name: 'تنظيف بشرة', price: 150, icon: 'fa-face-laugh-beam' },
            { id: 'r18', category: 'cat_laser', name: 'إزالة الشعر بالليزر (الجلسة)', price: 400, icon: 'fa-bolt' }
        ];

        const defaultState = {
            salonInfo: {
                name: 'صالوني',
                sub: 'صالون',
                address: '',
                phone: '',
                paymentNumbers: ''
            },
            users: [
                { id: 'u-admin', displayName: 'المدير', roleTitle: 'مدير', username: 'admin', password: '1234', pin: '1234', permissions: { pos: true, invoices: true, clients: true, editInvoices: true, reports: true, catalog: true, barbers: true, attendance: true, users: true, settings: true } },
                { id: 'u-omar', displayName: 'omar', roleTitle: 'كاشير', username: 'omar', password: '1111', pin: '1111', permissions: { pos: true, invoices: true, clients: true, editInvoices: false, reports: false, catalog: false, barbers: false, attendance: true, users: false, settings: false } },
                { id: 'u-sara', displayName: 'sara', roleTitle: 'كاشير', username: 'sara', password: '2222', pin: '2222', permissions: { pos: true, invoices: true, clients: true, editInvoices: false, reports: false, catalog: false, barbers: false, attendance: false, users: false, settings: false } }
            ],
            barbers: [
                { id: 'b1', name: 'أحمد', phone1: '01011112222', phone2: '', role: 'barber', payType: 'commission', baseSalary: 0, commissionPct: 30, skinPct: 15, shiftStart: '12:00', lateHourRate: 30 },
                { id: 'b2', name: 'فتحي', phone1: '01022223333', phone2: '', role: 'barber', payType: 'both', baseSalary: 3500, commissionPct: 25, skinPct: 10, shiftStart: '12:00', lateHourRate: 25 },
                { id: 'b3', name: 'يوسف', phone1: '01033334444', phone2: '', role: 'barber', payType: 'salary', baseSalary: 6000, commissionPct: 0, skinPct: 10, shiftStart: '12:00', lateHourRate: 25 },
                { id: 'b4', name: 'عبد الرحمن', phone1: '01044445555', phone2: '', role: 'barber', payType: 'both', baseSalary: 4000, commissionPct: 20, skinPct: 10, shiftStart: '13:00', lateHourRate: 25 },
                { id: 'b8', name: 'مصطفى', phone1: '01088889999', phone2: '', role: 'skincare', payType: 'both', baseSalary: 3000, commissionPct: 25, skinPct: 25, shiftStart: '12:00', lateHourRate: 25 },
                { id: 'b5', name: 'كريم', phone1: '01055556666', phone2: '', role: 'assistant', payType: 'both', baseSalary: 2500, commissionPct: 0, skinPct: 15, shiftStart: '11:30', lateHourRate: 15 },
                { id: 'b6', name: 'omar', phone1: '01066667777', phone2: '', role: 'cashier', payType: 'salary', baseSalary: 4500, commissionPct: 0, skinPct: 0, shiftStart: '11:30', lateHourRate: 20 },
                { id: 'b7', name: 'سعيد', phone1: '01077778888', phone2: '', role: 'cleaner', payType: 'salary', baseSalary: 3000, commissionPct: 0, skinPct: 0, shiftStart: '11:00', lateHourRate: 15 }
            ],
            clients: [{ id: 'c-1', name: 'خالد ناصر', phone: '01099887766', createdAt: getTodayISO() }],
            attendanceRecords: {},
            advances: [
                { id: 'adv-1', staffId: 'b1', staffName: 'أحمد', amount: 300, reason: 'سُلفة نقدية', date: getTodayISO() },
                { id: 'adv-2', staffId: 'b5', staffName: 'كريم', amount: 150, reason: 'سُلفة منتصف الشهر', date: getTodayISO() }
            ],
            categories: [
                { id: 'cat_cut', name: 'خدمات القص', icon: 'fa-scissors' },
                { id: 'cat_style', name: 'خدمات التصفيف', icon: 'fa-wind' },
                { id: 'cat_haircare', name: 'خدمات العناية بالشعر', icon: 'fa-droplet' },
                { id: 'cat_beard', name: 'خدمات العناية بالدقن', icon: 'fa-face-smile' },
                { id: 'cat_smooth', name: 'خدمات تنعيم الشعر', icon: 'fa-wand-magic-sparkles' },
                { id: 'cat_dyes', name: 'خدمات الصبغات', icon: 'fa-mortar-pestle' },
                { id: 'cat_skin', name: 'خدمات العناية بالبشرة', icon: 'fa-face-laugh-beam' },
                { id: 'cat_scrub', name: 'الاسكرابات', icon: 'fa-jar' },
                { id: 'cat_groom', name: 'باكدجات خاصة بالعريس', icon: 'fa-crown' },
                { id: 'cat_nails', name: 'مانيكير وبديكير', icon: 'fa-hand-sparkles' },
                ...READY_CATS
            ],
            catalog: [
                { id: 's1', category: 'cat_cut', name: 'شعر', price: 150, icon: 'fa-scissors' },
                { id: 's2', category: 'cat_cut', name: 'طفل (تحت 15 سنة)', price: 100, icon: 'fa-child' },
                { id: 's3', category: 'cat_cut', name: 'دقن', price: 100, icon: 'fa-face-smile' },
                { id: 's4', category: 'cat_cut', name: 'حلاقة دقن بالشفره', price: 130, icon: 'fa-pen-nib' },
                { id: 's5', category: 'cat_cut', name: 'تحديد شعر ودقن', price: 100, icon: 'fa-ruler-horizontal' },
                { id: 's6', category: 'cat_style', name: 'سيشوار شعر', price: 75, icon: 'fa-wind' },
                { id: 's7', category: 'cat_style', name: 'استشوار دقن', price: 80, icon: 'fa-wind' },
                { id: 's8', category: 'cat_style', name: 'مكواه شعر', price: 100, icon: 'fa-fire' },
                { id: 's9', category: 'cat_style', name: 'كيرلي تويست', price: 100, icon: 'fa-hurricane' },
                { id: 's10', category: 'cat_style', name: 'كيرلي ستايل', price: 400, icon: 'fa-hurricane' },
                { id: 's11', category: 'cat_style', name: 'ويفي', price: 80, icon: 'fa-water' },
                { id: 's12', category: 'cat_beard', name: 'حمام زيت بالعسل والاعشاب للدقن', price: 150, icon: 'fa-leaf' },
                { id: 's13', category: 'cat_beard', name: 'حمام زيت بالكولاجين للدقن', price: 200, icon: 'fa-droplet' },
                { id: 's14', category: 'cat_beard', name: 'جلسة ازالة القشره للدقن', price: 200, icon: 'fa-sparkles' },
                { id: 's15', category: 'cat_haircare', name: 'جلسة علاج التساقط', price: 300, icon: 'fa-droplet' },
                { id: 's16', category: 'cat_smooth', name: 'فرد شعري مصري', price: 250, icon: 'fa-wand-magic-sparkles' },
                { id: 's17', category: 'cat_smooth', name: 'خدمة بروتين (البروتين الخاص بالعميل)', price: 400, icon: 'fa-bolt' },
                { id: 's18', category: 'cat_dyes', name: 'صبغة شعر اصفر (GOLD)', price: 400, icon: 'fa-mortar-pestle' },
                { id: 's19', category: 'cat_dyes', name: 'صبغة شعر سيلفر (خصل)', price: 300, icon: 'fa-mortar-pestle' },
                { id: 's20', category: 'cat_skin', name: 'تنظيف بشرة عميق 7 مراحل بجهاز الهيدرافيشل', price: 350, icon: 'fa-face-laugh-beam' },
                { id: 's21', category: 'cat_scrub', name: 'اسكراب وجه بالقهوة والذهب', price: 100, icon: 'fa-jar' },
                { id: 's22', category: 'cat_groom', name: 'باكدج العريس الملكي', price: 1000, icon: 'fa-crown' },
                { id: 's23', category: 'cat_nails', name: 'مانيكير', price: 150, icon: 'fa-hand-sparkles' },
                { id: 's24', category: 'cat_nails', name: 'بديكير', price: 200, icon: 'fa-hand-sparkles' },
                ...READY_SVCS
            ],
            invoices: [
                {
                    id: 1303, date: getTodayISO(), time: '08:17 م', barberId: 'b1', barberName: 'أحمد',
                    clientName: 'خالد ناصر', clientPhone: '01099887766', paymentMethod: 'cash',
                    subtotal: 700, discount: 0, total: 700, cashierName: 'omar', deleted: false,
                    items: [
                        { itemId: 's16', name: 'فرد شعري مصري', category: 'cat_smooth', price: 250, qty: 1 },
                        { itemId: 's18', name: 'صبغة شعر اصفر (GOLD)', category: 'cat_dyes', price: 250, qty: 1 },
                        { itemId: 's13', name: 'حمام زيت بالكولاجين للدقن', category: 'cat_beard', price: 200, qty: 1 }
                    ]
                }
            ],
            auditLogs: []
        };

        let appState = loadState();
        let currentUser = null;
        let selectedBarberId = '__shop';
        let selectedCategoryId = appState.categories[0]?.id || 'cat_cut';
        let servicesBoxVisible = true;
        let editingInvoiceId = null;
        let staffRoleFilter = 'all';
        let currentDraft = { items: [], paymentMethod: 'cash', discount: 0 };

        // تنقية البيانات: أي نص فيه < أو > أو " بيتحوّل لشكل مشابه ماينفعش يتنفّذ كـ HTML. بتحمي من حقن كود في الأسماء والحجوزات القادمة من الزباين
        function sanitizeDeep(o, d) {
            d = d || 0; if (!o || typeof o !== 'object' || d > 12) return o;
            const clean = v => (typeof v === 'string' && /[<>"]/.test(v) && !/^data:/.test(v)) ? v.replace(/</g, '＜').replace(/>/g, '＞').replace(/"/g, '″') : v;
            if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { const v = o[i]; if (v && typeof v === 'object') sanitizeDeep(v, d + 1); else o[i] = clean(v); } return o; }
            for (const k in o) { const v = o[k]; if (v && typeof v === 'object') sanitizeDeep(v, d + 1); else o[k] = clean(v); }
            return o;
        }
        function loadState() {
            try { const s = localStorage.getItem(STORAGE_KEY); if (s) return sanitizeDeep(JSON.parse(s)); } catch (e) {}
            startedVirgin = true;
            return JSON.parse(JSON.stringify(defaultState));
        }

        // ---- المزامنة: dirty = في تعديلات على الجهاز لسه ماوصلتش للسحابة | base = آخر نسخة معروفة في السحابة ----
        const LS_DIRTY = 'tb_dirty', LS_BASE = 'tb_base';
        // ---- قفل النسخ القديمة: البيانات الحية بقت في مسار جديد، والمسار القديم مقفول للكتابة من قواعد Firebase ----
        // APP_BUILD = رقم نسخة البرنامج ده | القواعد في Firebase بترفض أي كتابة رقم نسختها أقل من الحد الأدنى
        const PAYLBL = { cash: 'كاش', instapay: 'إنستا باي', vodafone: 'فودافون كاش', card: 'فيزا', visa: 'إنستا باي', wallet: 'فودافون كاش' };
        const APP_BUILD = 175, CLOUD_NODE = 'tommy_barber_v8', OLD_NODE = 'tommy_barber_exact_clone_v7';
        // DISPLAY_VER = رقم النسخة اللي بيتعرض للمستخدم (برا في شاشة الدخول وجوه في الهيدر). مصدر واحد بس عشان الاتنين يفضلوا متطابقين دايماً
        const DISPLAY_VER = '12.70';
        let pushDenied = false, migTried = false, cloudNode = CLOUD_NODE;
        // هوية الصالون: الاسم بيتحوّل لإيميل داخلي ثابت (العميل مايشوفوش). إيميل عادي بيفضل شغال زي ما هو (صالون فادي)
        const SALON_DOMAIN = 'salon.example.com';
        const normSalonName = n => String(n || '').normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
        const salonEmail = n => 'h' + _hex(sha256b(new TextEncoder().encode('tbsalon:' + normSalonName(n)))).slice(0, 32) + '@' + SALON_DOMAIN;
        // نفس فكرة اسم الصالون لكن برقم الهاتف: يُحوَّل إلى بريد إلكتروني داخلي ثابت، فيصبح رقم الهاتف نفسه هو اسم المستخدم لتسجيل الدخول (بدون SMS أو أي تكلفة)
        const normPhone = p => { let d = String(p || '').replace(/\D/g, ''); if (d.length === 12 && d.startsWith('20')) d = '0' + d.slice(2); else if (d.length === 10 && d[0] === '1') d = '0' + d; return d; };
        const isPhoneLike = t => { const d = normPhone(t); return d.length >= 9 && d.length <= 13; };
        const phoneEmail = p => 'p' + _hex(sha256b(new TextEncoder().encode('tbphone:' + normPhone(p)))).slice(0, 32) + '@' + SALON_DOMAIN;
        const resolveLogin = t => { t = String(t || '').trim(); if (t.includes('@')) return t.toLowerCase(); return isPhoneLike(t) ? phoneEmail(t) : salonEmail(t); };
        const LEGACY_EMAIL = 'salon@tommy.com';
        const isSalonAcct = em => String(em || '').trim().toLowerCase() !== LEGACY_EMAIL;   // أي حساب غير حساب فادي الأساسي = صالون بمساره الخاص
        const isDirty = () => { try { return localStorage.getItem(LS_DIRTY) === '1'; } catch (e) { return false; } };
        const setDirty = v => { try { v ? localStorage.setItem(LS_DIRTY, '1') : localStorage.removeItem(LS_DIRTY); } catch (e) { } };
        const getBase = () => { try { return Number(localStorage.getItem(LS_BASE)) || 0; } catch (e) { return 0; } };
        const setBase = t => { try { localStorage.setItem(LS_BASE, String(t || 0)); } catch (e) { } };
        // ختم وقت أي تعديل لازم يبقى أكبر من آخر نسخة شافها الجهاز، حتى لو ساعة الجهاز متأخرة. قواعد Firebase بترفض أي رفع _ts بتاعه أقدم من اللي في السحابة
        // رقم مميز لكل فاتورة جديدة (غير رقم الفاتورة): بيفرّق بين فاتورتين خدوا نفس الرقم على جهازين
        function invUid() { const a = new Uint8Array(6); try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < 6; i++) a[i] = Math.floor(Math.random() * 256); } return Date.now().toString(36) + Array.from(a, b => b.toString(16).padStart(2, '0')).join(''); }
        const nextTs = () => Math.max(Date.now(), getBase() + 1, (Number(appState && appState._ts) || 0) + 1);
        let cloudOnline = false, quotaWarned = false;
        function setSyncUi() {
            const el = document.getElementById('sync-ind'); if (!el) return;
            let t, c;
            if (!cloudRef) { t = navigator.onLine === false ? 'أوفلاين - محفوظ على الجهاز' : 'جاري الاتصال...'; c = navigator.onLine === false ? 'text-amber-300' : 'text-gray-400'; }
            else if (!cloudOnline || !cloudSynced) { t = isDirty() ? 'أوفلاين - هيترفع لما النت يرجع' : 'أوفلاين'; c = 'text-amber-300'; }
            else if (pushDenied) { t = 'الرفع مرفوض - حدّث البرنامج'; c = 'text-red-400'; }
            else if (isDirty()) { t = 'جاري الرفع...'; c = 'text-sky-300'; }
            else { t = 'متزامن ✓'; c = 'text-emerald-400'; }
            el.textContent = t; el.className = 'text-[10px] font-bold whitespace-nowrap ' + c;
        }
        function syncNow() {
            if (!cloudRef || !cloudOnline) { showToast('لا يوجد اتصال بالإنترنت حاليًا. التعديلات محفوظة على الجهاز وستُرفع تلقائيًا عند عودة الاتصال', 'error'); return; }
            if (isDirty()) { pushCloud(); showToast('جاري رفع التعديلات...'); return; }
            cloudRef.once('value').then(sn => { const r = sn.val(); if (r && (r._ts || 0) !== (appState._ts || 0) && !isDirty()) applyRemote(r); showToast('البيانات متزامنة ✓'); }).catch(() => showToast('تعذر الاتصال بالسحابة', 'error'));
        }
        // جهاز عمره ما سحب بيانات الصالون من السحابة: بياناته المحلية افتراضية، فمايرفعش ومايدمجش، ياخد اللي في السحابة بس
        function neverPulled() { try { return !localStorage.getItem('tb_pulled') && !(getBase() > 0); } catch (e) { return false; } }
        function pushCloud() {
            if (!cloudRef || !cloudSynced) return;
            if (typeof salonPushOk === 'function' && !salonPushOk()) return;   // صالون لم يُفعَّل بعد أو انتهى اشتراكه: لا يُرفع شيء
            // حماية من الرجوع لورا: جهاز جديد/متمسح مايرفعش حاجة على بيانات الصالون الأساسية قبل ما ياخد اللي في السحابة
            if ((startedVirgin || neverPulled()) && cloudNode === CLOUD_NODE) return;
            // حماية تانية: قبل أي رفع نتأكد إن السحابة مش أحدث من اللي الجهاز شافه. لو أحدث، مانكتبش فوقها وننتظر تنزل ونندمج
            if (!pushCloud._ok) {
                if (pushCloud._chk) return;
                pushCloud._chk = true;
                const go = () => { pushCloud._chk = false; pushCloud._ok = true; try { pushCloud(); } finally { pushCloud._ok = false; } };
                cloudRef.child('_ts').once('value').then(s => {
                    const rts = Number(s.val()) || 0;
                    if (rts > (getBase() || 0) && rts !== (appState._ts || 0)) { pushCloud._chk = false; try { setSyncUi(); } catch (e) { } return; }
                    go();
                }, go);
                return;
            }
            try {
                // تعديلات اتعملت والساعة متأخرة (أو من نسخة قديمة): ختمها أقدم من السحابة فالقواعد هترفضها. نرفع ختمها فوق آخر نسخة معروفة
                if ((Number(appState._ts) || 0) <= getBase()) { appState._ts = nextTs(); try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) { } }
                const snap = JSON.parse(JSON.stringify(appState)), ts = snap._ts;
                snap.appVer = APP_BUILD;   // ختم النسخة: القواعد بترفض الكتابة من غير الرقم ده أو لو أقل من الحد الأدنى
                // _prev = ختم نسخة السحابة التي بُني عليها هذا التعديل. القواعد ترفض الرفع إذا تغيّرت نسخة السحابة في الأثناء (جهاز آخر رفع قبلنا بلحظة)، حتى لا يكتب أي جهاز فوق عمل جهاز آخر دون دمج
                snap._prev = getBase();
                cloudRef.set(snap).then(() => { pushDenied = false; setBase(ts); if ((appState._ts || 0) === ts) setDirty(false); setSyncUi(); }).catch(err => {
                    if (err && /permission/i.test(String(err.code || err.message || ''))) {
                        // قبل ما نقول "حدّث البرنامج": نشوف هل الرفض سببه إن جهاز تاني سبقنا. ساعتها مستنيين نسخته تنزل وتندمج (onRemote) وبعدها نرفع تاني
                        cloudRef.child('_ts').once('value').then(s => {
                            const rts = Number(s.val()) || 0;
                            if (rts === ts) { setBase(ts); if ((appState._ts || 0) === ts) setDirty(false); setSyncUi(); return; }   // الرفع بتاعنا كان وصل فعلاً
                            if (rts !== getBase()) { setSyncUi(); return; }   // تعارض: هيتحل بالدمج أول ما نسخة السحابة توصل
                            denied();
                        }, denied);
                    }
                });
                function denied() {
                        const first = !pushDenied; pushDenied = true; setSyncUi();
                        if (first) askBox('لازم تحدّث البرنامج', '<p class="text-gray-200 leading-relaxed text-xs">السحابة رفضت رفع التعديلات من الصفحة دي لأن نسخة البرنامج قديمة أو الربط اتقفل.<br>اقفل البرنامج وافتحه تاني (أو امسح الكاش / اعمل تحديث للصفحة). لو المشكلة فضلت كلّم الدعم.</p>', () => { try { location.reload(); } catch (e) { } }, 'تحديث الصفحة');
                }
            } catch (e) { }
        }
        function saveState(quiet) {
            // quiet = ترقيع داخلي (ترحيل بيانات) مايتحسبش تعديل ومايبوّظش نسخة السحابة
            const real = !quiet && !isApplyingRemote;
            if (real) appState._ts = nextTs();
            try { sanitizeDeep(appState); } catch (e) { }
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); }
            catch (e) { if (!quotaWarned) { quotaWarned = true; try { showToast('مساحة التخزين على الجهاز ممتلئة! صغّر الصور أو اعمل نسخة احتياطية', 'error'); } catch (x) { } } }
            if (real) { setDirty(true); pushCloud(); if (cloudRef && cloudSynced) { try { bpSchedule(); } catch (e) { } try { if (typeof shSchedule === 'function') shSchedule(); } catch (e) { } try { if (typeof spSchedule === 'function') spSchedule(); } catch (e) { } } setSyncUi(); }
            try { if (usbFileHandle) writeToUsbFile(); } catch (e) { }
        }

        async function linkUsbBackupFolder() {
            if (typeof window.showSaveFilePicker !== 'function') {
                showToast('لربط الفلاشة مباشرة افتح البرنامج من رابطك الرسمي في Chrome أو Edge', 'error');
                return;
            }
            try {
                usbFileHandle = await window.showSaveFilePicker({
                    suggestedName: 'SKYDEN_USB_BACKUP.json',
                    types: [{ description: 'JSON Backup', accept: { 'application/json': ['.json'] } }]
                });
                await writeToUsbFile();
                const el = document.getElementById('usb-sync-status');
                if (el) el.textContent = `✓ متصل بالفلاشة (${usbFileHandle.name}) — يحفظ تلقائياً`;
                showToast('تم ربط الفلاشة بنجاح! سيتم الحفظ عليها تلقائياً مع كل عملية');
            } catch (e) {
                if (e.name !== 'AbortError') showToast('تعذر الوصول للمسار المختار', 'error');
            }
        }

        async function writeToUsbFile() {
            if (!usbFileHandle) return;
            try {
                const writable = await usbFileHandle.createWritable();
                await writable.write(JSON.stringify(appState, null, 2));
                await writable.close();
            } catch (e) {}
        }

        function logAudit(text) {
            appState.auditLogs.unshift({ id: 'a-' + Date.now(), text, user: currentUser ? currentUser.displayName : 'النظام', time: `${getTodayISO()} ${getTimeStr()}` });
            if (appState.auditLogs.length > 600) appState.auditLogs.length = 600;
        }

        // تحميل مكتبة Firebase بعد ما البرنامج يشتغل (عشان النت الضعيف مايعلّقش البرنامج)، وبيعيد المحاولة لوحده
        let fbLoading = false;
        function loadFirebase() {
            if (fbLoading) return; fbLoading = true;
            const urls = ['app', 'database', 'auth', 'storage'].map(n => `https://www.gstatic.com/firebasejs/10.12.2/firebase-${n}-compat.js`);
            const run = (i, tries) => {
                if (i >= urls.length) { fbLoading = false; initCloudSync(); return; }
                const sc = document.createElement('script'); sc.src = urls[i];
                sc.onload = () => run(i + 1, 0);
                sc.onerror = () => { sc.remove(); if (i >= 2 && tries >= 1) { run(i + 1, 0); return; } setTimeout(() => run(i, tries + 1), 8000); };
                document.head.appendChild(sc);
            };
            run(0, 0);
        }
        window.addEventListener('online', () => { if (typeof firebase === 'undefined' || !cloudRef) { fbLoading = false; initCloudSync(); } setSyncUi(); });
        window.addEventListener('offline', () => { cloudOnline = false; setSyncUi(); });

        // ===== بوابة الربط الإجباري: الجهاز لازم يتربط بالسحابة مرة (بإيميل الصالون) قبل ما يسجّل دخول =====
        const linkedOk = () => { try { return localStorage.getItem('tb_linked_ok') === '1'; } catch (e) { return false; } };
        let gateOn = !linkedOk(), gateTimer = null, cloudAuthed = false;
        function gateRender(mode, msg) {
            if (!gateOn) return;
            let g = document.getElementById('link-gate');
            if (!g) { g = document.createElement('div'); g.id = 'link-gate'; g.className = 'fixed inset-0 z-[400] bg-[#0B0A08] flex items-center justify-center p-4 overflow-y-auto'; document.body.appendChild(g); }
            if (mode === 'signup') { clearTimeout(gateTimer); g.innerHTML = signupHtml(msg); return; }
            if (mode === 'form') {   // الجهاز مش مربوط: بنعرض شاشة الدخول العادية (اسم المستخدم + كلمة المرور) بدل شاشة الإيميل
                clearTimeout(gateTimer); g.remove(); try { renderLoginUsers(); } catch (e) { }
                const m = document.getElementById('pin-lock-msg'); if (m && msg) { m.textContent = msg; m.classList.remove('hidden'); setTimeout(() => m.classList.add('hidden'), 6000); }
                try { const u = document.getElementById('lg-user'); if (u && /^[0-9a-f]{20,}@/.test(u.value)) u.value = ''; } catch (e) { }
                return;
            }
            const inp = 'fx-in';
            g.innerHTML = `<div class="fx-card text-center"><svg class="app-logo fx-logo"><use href="#logo"/></svg><div class="fx-brand">${esc(APP_BRAND)}</div>` + (mode === 'check'
                ? `<p class="text-gray-300 text-sm fx-shim">جاري التحقق...</p>`
                : `${msg ? `<p class="text-red-400 text-xs font-bold">${msg}</p>` : ''}<input id="gt-e" type="text" autocapitalize="none" spellcheck="false" autocomplete="email" inputmode="email" dir="ltr" placeholder="اسم الصالون أو رقم التليفون أو الإيميل" class="${inp}"><input id="gt-p" dir="ltr" type="password" autocomplete="off" placeholder="كلمة المرور" class="${inp}"><button type="button" onclick="gateLink()" class="fx-btn2"><span class="fx-shim">دخول</span></button><button type="button" onclick="resetByEmail(document.getElementById('gt-e').value)" class="fx-link">نسيت الباسورد؟</button><div class="text-gray-500 text-xs" style="margin-top:.4rem">لسه مسجّلتش؟</div><button type="button" onclick="gateRender('signup')" class="fx-btn"><span>تسجيل حساب جديد</span></button><button type="button" onclick="dlOpen()" class="fx-btn2"><span class="fx-shim">تحميل التطبيق</span></button><a href="staffportal.html" class="fx-link" style="display:block;margin-top:.5rem">دخول الموظفين</a><a href="https://wa.me/201000746687" target="_blank" rel="noopener" class="fx-wa" aria-label="واتساب"><svg viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg></a>`) + `</div>`;
            clearTimeout(gateTimer); if (mode === 'check') gateTimer = setTimeout(() => gateRender('form', 'لا يوجد اتصال بالسحابة. تأكد من الإنترنت وحاول مرة أخرى.'), 25000);
        }
        function gateBack() { document.getElementById('link-gate')?.remove(); gateOn = !linkedOk(); }
        function gateHide() { gateOn = false; clearTimeout(gateTimer); document.getElementById('link-gate')?.remove(); }
        function gateInit() { if (!gateOn) return; gateRender(localStorage.getItem('tb_sync_email') ? 'check' : 'form'); }
        function gateLink() { gateLinkWith(document.getElementById('gt-e').value, document.getElementById('gt-p').value); }
        // دخول الجهاز بحساب الصالون (الإيميل + الباسورد): بندخل على Firebase مباشرة، والجلسة بيحفظها Firebase بنفسه.
        // الباسورد مابيتحفظش على الجهاز خالص (قبل كده كان بيتحفظ كنص عادي tb_sync_pass)
        let gateBusy = false;
        function gateLinkWith(user, p) {
            const e = resolveLogin(user);
            if (!String(user || '').trim() || !p) { gateRender('form', 'اكتب الإيميل وكلمة المرور'); return; }
            if (gateBusy) return;
            if (typeof firebase === 'undefined' || !firebase.auth) { gateRender('form', 'لا يوجد اتصال بالإنترنت حاليًا. تأكد من الإنترنت وحاول مرة أخرى.'); loadFirebase(); return; }
            gateBusy = true; gateRender('check');
            try { if (!firebase.apps.length) firebase.initializeApp(firebaseConfig); } catch (x) { }
            firebase.auth().signInWithEmailAndPassword(e, p).then(cred => {
                const finishLink = () => {
                    // جهاز عمره ما اتربط (أو كان على حساب تاني): بياناته تجريبية أو قديمة، فبنمسحها ونسحب بيانات الصالون من السحابة
                    const prev = String(localStorage.getItem('tb_sync_email') || '').toLowerCase();
                    if (!prev || prev !== e) { try { localStorage.removeItem('tb_pulled'); localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(LS_DIRTY); localStorage.removeItem(LS_BASE); } catch (x) { } }
                    try { localStorage.setItem('tb_sync_email', e); localStorage.removeItem('tb_sync_pass'); localStorage.setItem('tb_first_login', String(Date.now())); } catch (x) { }
                    setTimeout(() => location.reload(), 150);
                };
                // الحساب ده ممكن يكون حساب بوابة موظف (إيميل/باسورد اتسجل وقت التقديم) مش حساب صالون خالص - منمنعه يربط الجهاز أو يلمس بيانات صالون
                const u = cred && cred.user;
                if (u && u.uid) {
                    try {
                        const dbx = firebase.database();
                        dbx.ref('staff_portal_lookup_s/' + u.uid).once('value').then(snap => {
                            if (snap.exists()) { try { firebase.auth().signOut(); } catch (x) { } gateBusy = false; gateRender('form', 'ده حساب موظف، مش حساب صالون. استخدم رابط بوابة الموظف اللي صاحب الصالون بعتهولك بدل ده'); return; }
                            finishLink();
                        }).catch(() => finishLink());
                    } catch (x) { finishLink(); }
                } else finishLink();
            }, err => { gateBusy = false; gateAuthFail(err); });
        }
        function gateAuthFail(err) {
            const bad = /auth\/(invalid-credential|wrong-password|user-not-found|user-disabled|invalid-email|invalid-login-credentials)/.test((err && err.code) || '');
            if (bad) { try { localStorage.removeItem('tb_linked_ok'); localStorage.removeItem('tb_sync_pass'); } catch (x) { } gateOn = true; gateRender('form', 'الإيميل أو كلمة المرور غير صحيحة'); }
            else if (/too-many-requests/.test((err && err.code) || '')) { gateOn = true; gateRender('form', 'محاولات كتير. استنى شوية وجرّب تاني، أو دوس "نسيت؟" عشان يوصلك رابط على الإيميل.'); }
            else if (gateOn) gateRender('form', 'تعذر الاتصال بالسحابة. اتأكد من النت وجرّب تاني.');
        }
        // حساب صالون جديد بيشتغل على مساره الخاص salons/<uid>. أي حساب تاني (صالون فادي) بيفضل على المسار الأساسي
        function routeNode(user, em) {
            if (user && user.uid && isSalonAcct(em)) { cloudNode = 'salons/' + user.uid; cloudRef = db.ref(cloudNode); migTried = true; }
        }
        // عشان ملفات تانية (زي شات الدعم الفني) تعرف uid الصالون الحالي من غير ما تلمس cloudNode نفسه أبدًا
        window.getSalonUid = function () {
            try { const u = firebase.auth().currentUser; return (u && u.uid && cloudNode === 'salons/' + u.uid) ? u.uid : null; } catch (e) { return null; }
        };
        function initCloudSync() {
            if (typeof firebase === 'undefined' || !firebase.database) { loadFirebase(); return; }
            try { if (!firebase.apps.length) firebase.initializeApp(firebaseConfig); db = firebase.database(); cloudRef = db.ref(CLOUD_NODE); } catch (e) { }
            if (!cloudRef) return;
            try { db.ref('.info/connected').on('value', s => { cloudOnline = s.val() === true; setSyncUi(); if (cloudOnline && cloudSynced && isDirty()) pushCloud(); }); } catch (e) { }
            const em = localStorage.getItem('tb_sync_email'), pw = localStorage.getItem('tb_sync_pass');
            const authed = user => { cloudAuthed = true; routeNode(user, em); attachCloud(); };
            if (em && pw && firebase.auth) {   // أجهزة قديمة كانت حافظة الباسورد: ندخل بيه مرة أخيرة ونمسحه، وبعد كده الجلسة بتاعة Firebase بتكفي
                firebase.auth().signInWithEmailAndPassword(em, pw).then(cred => { try { localStorage.removeItem('tb_sync_pass'); } catch (x) { } authed(cred && cred.user); }).catch(err => { gateAuthFail(err); showToast('تعذر الدخول بحساب الصالون: راجع الإيميل والباسورد', 'error'); attachCloud(); });
            } else if (em && firebase.auth) {   // الجلسة المحفوظة عند Firebase
                let done = false;
                const off = firebase.auth().onAuthStateChanged(user => {
                    if (done) return; done = true; try { off(); } catch (x) { }
                    if (user && String(user.email || '').toLowerCase() === String(em).toLowerCase()) { authed(user); return; }
                    // الجلسة خلصت (خروج من الحساب، تغيير الباسورد من جهاز تاني، أو مسح بيانات المتصفح): نطلب الإيميل والباسورد تاني. بيانات الجهاز مابتتمسحش
                    try { localStorage.removeItem('tb_linked_ok'); } catch (x) { } gateOn = true; gateRender('form', 'سجّل دخول تاني بالإيميل وكلمة المرور');
                });
            }
            else if (gateOn) { gateRender('form'); }   // جهاز لم يسجّل الدخول بعد بحساب الصالون: لا اتصال بالسحابة ولا دخول حتى يسجّل
            else attachCloud();
        }
        // دمج نسختين لما الجهازين اتعدّلوا في نفس الوقت: بنضم العناصر من الطرفين (بالـ id) والأحدث بيكسب لو نفس العنصر
        // جهازين عملوا فاتورة جديدة في نفس اللحظة (أو واحد كان أوفلاين) فالاتنين خدوا نفس الرقم. الدمج بالرقم كان بيرمي واحدة منهم.
        // كل فاتورة جديدة ليها uid مميز: لو نفس الرقم وuid مختلف يبقى دول فاتورتين، فبنرقّم فاتورة الجهاز ده برقم جديد بدل ما تضيع
        function renumberClashes(r, l) {
            const ri = Array.isArray(r.invoices) ? r.invoices : [], li = Array.isArray(l.invoices) ? l.invoices : [];
            const byId = new Map(ri.map(x => [String(x && x.id), x])); let top = Math.max(Number(r.lastInvId) || 0, Number(l.lastInvId) || 0, ...ri.map(x => Number(x && x.id) || 0), ...li.map(x => Number(x && x.id) || 0)), moved = [];
            const out = li.map(x => {
                const o = x && byId.get(String(x.id));
                if (!o || !x.uid || !o.uid || o.uid === x.uid) return x;
                const y = Object.assign({}, x, { id: ++top, renumberedFrom: x.id }); moved.push(x.id + '→' + y.id); return y;
            });
            return { l: moved.length ? Object.assign({}, l, { invoices: out, lastInvId: top }) : l, moved, top };
        }
        function mergeStates(r, l) {
            const rc = renumberClashes(r, l); l = rc.l;
            if (rc.moved.length) { try { setTimeout(() => showToast('فاتورة اتعملت على جهازين بنفس الرقم، اترقّمت برقم جديد: ' + rc.moved.join('، '), 'error'), 800); } catch (e) { } }
            const lNew = (l._ts || 0) >= (r._ts || 0);
            const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
            const idArr = a => Array.isArray(a) && a.every(x => isObj(x) && x.id !== undefined);
            const mv = (rv, lv) => {
                if (rv === undefined) return lv; if (lv === undefined) return rv;
                if (idArr(rv) && idArr(lv) && (rv.length || lv.length)) {
                    const win = lNew ? lv : rv, lose = lNew ? rv : lv, ids = new Set(win.map(x => x.id));
                    return win.concat(lose.filter(x => !ids.has(x.id)));
                }
                if (isObj(rv) && isObj(lv)) { const o = {}; new Set([...Object.keys(rv), ...Object.keys(lv)]).forEach(k => { o[k] = mv(rv[k], lv[k]); }); return o; }
                return lNew ? lv : rv;
            };
            const m = mv(r, l); try { keepNewerCreds(m.users, r.users); keepNewerCreds(m.users, l.users); } catch (e) { } m._ts = Math.max(r._ts || 0, l._ts || 0) + 1;
            m.lastInvId = Math.max(Number(r.lastInvId) || 0, Number(l.lastInvId) || 0, rc.top || 0);   // ترقيم الفواتير مايرجعش لورا بعد الدمج
            return m;
        }
        function attachCloud() {
            // أول مرة المسار الجديد بيبقى فاضي: ننقل له بيانات المسار القديم مرة واحدة (مع حماية من رفع نسخة قديمة بالغلط)
            const migrateOld = (first, n) => {
                db.ref(OLD_NODE).once('value').then(s => {
                    const o = s.val();
                    if (o) { showToast('تنبيه: بيانات الصالون الحالية غير ظاهرة على السحابة. لم يُرفع شيء، تأكد من الإنترنت وأعد فتح البرنامج', 'error'); }   // عُطِّل النقل التلقائي من المسار القديم: كان يمكن أن يرفع بيانات قديمة فوق الجديدة
                    else if (!startedVirgin || first) saveState();
                }, () => { if ((n || 0) < 5) setTimeout(() => migrateOld(first, (n || 0) + 1), 4000); else showToast('تعذر نقل البيانات للمسار الجديد. اتأكد من النت وافتح البرنامج تاني', 'error'); });
            };
            cloudRef.on('value', (snap) => {
                const remote = snap.val(), first = !cloudSynced; cloudSynced = true; cloudOnline = true; setSyncUi(); if (cloudAuthed) { try { localStorage.setItem('tb_linked_ok', '1'); } catch (x) { } gateHide(); }
                if (first) setTimeout(() => { try { bpListen(); bpPublish(); bpBadge(); } catch (e) { } try { if (typeof stListen === 'function') stListen(); } catch (e) { } try { if (typeof shListen === 'function') { shListen(); shPublish(); } } catch (e) { } try { if (typeof spListen === 'function') { spListen(); spPublish(true); } } catch (e) { } }, 1500);
                if (!remote) { if (cloudNode !== CLOUD_NODE) { showToast('بيانات الصالون مش موجودة على السحابة', 'error'); return; } if (migTried) { if (!startedVirgin || first) saveState(); return; } migTried = true; migrateOld(first, 0); return; }
                onRemote(remote, first);
            }, () => { cloudSynced = false; setSyncUi(); try { localStorage.removeItem('tb_linked_ok'); } catch (x) { } gateOn = true; gateRender('form', 'سجّل دخول تاني بالإيميل وكلمة المرور'); if (currentUser) showToast('السحابة طالبة تسجيل دخول تاني بإيميل الصالون. شغلك محفوظ على الجهاز، اعمل خروج وادخل بالإيميل', 'error'); });   // الجلسة مرفوضة (باسورد اتغيّر أو حساب اتقفل): نطلب الدخول تاني
            function onRemote(remote, first) {
                const rt = remote._ts || 0, lt = appState._ts || 0;
                if (startedVirgin || (neverPulled() && cloudNode === CLOUD_NODE)) { applyRemote(remote); return; }          // جهاز جديد/متمسح: ياخد اللي في السحابة ومايرفعش حاجة فوقها
                if (rt === lt) { if (isDirty() && rt === getBase()) setDirty(false); setSyncUi(); return; }
                if (isDirty()) {
                    if (rt === getBase()) { pushCloud(); return; }            // السحابة زي ما سيبناها، والتعديل بتاعنا بس -> نرفعه
                    const merged = mergeStates(remote, appState);              // الاتنين اتعدّلوا -> ندمج
                    applyRemote(merged); setBase(rt);                          // الدمج مبني على نسخة السحابة rt: ده اللي لازم يتبعت في _prev
                    saveState(); showToast('تم دمج تعديلات من جهاز تاني'); return;
                }
                const localInv = (appState.invoices || []).length, remoteInv = (remote.invoices || []).length;
                if (first && localInv > 0 && remoteInv === 0) {
                    askBox('تنبيه مهم', `<p class="text-gray-200 leading-relaxed text-xs">السحابة فاضية من الفواتير، لكن الجهاز ده فيه <b class="text-gold">${localInv}</b> فاتورة. لو البيانات اتمسحت بالغلط ارفع بيانات الجهاز للسحابة. لو إنت اللي مسحتها (بداية جديدة) خد بيانات السحابة.</p>`, () => { setBase(rt); appState._ts = nextTs(); setDirty(true); try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) { } pushCloud(); }, 'ارفع بيانات الجهاز');   // اختيار صريح من صاحب الصالون: نكتب فوق السحابة بختم أحدث منها
                    const no = document.getElementById('ask-no'); if (no) { no.textContent = 'خد بيانات السحابة'; no.addEventListener('click', () => applyRemote(remote)); }
                    return;
                }
                applyRemote(remote);
            }
        }
        function applyRemote(remote) {
            isApplyingRemote = true; const prevUsers = (startedVirgin || neverPulled()) ? null : appState.users; startedVirgin = false; try { localStorage.setItem('tb_pulled', '1'); } catch (x) { }
            appState = {
                ...JSON.parse(JSON.stringify(defaultState)),
                ...remote,
                salonInfo: { ...defaultState.salonInfo, ...(remote.salonInfo || {}) },
                // نسخة سحابة ناقصة من غير مستخدمين: نفضل على المستخدمين اللي على الجهاز. قبل كده كانت بترجّع المستخدمين الافتراضيين (باسورد افتراضي) وممكن يترفعوا
                users: (Array.isArray(remote.users) && remote.users.length) ? remote.users : ((Array.isArray(appState.users) && appState.users.some(u => u && u.passHash)) ? appState.users : defaultState.users),
                barbers: remote.barbers || [],   // Firebase بيشيل المصفوفات الفاضية، فمانرجّعش بيانات تجريبية مكانها
                clients: remote.clients || [],
                attendanceRecords: remote.attendanceRecords || {},
                advances: remote.advances || [],
                categories: remote.categories || [],
                catalog: remote.catalog || [],
                invoices: remote.invoices || [],
                auditLogs: remote.auditLogs || []
            };
            try { sanitizeDeep(appState); } catch (e) { }
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) { }
            setBase(remote._ts || 0); setDirty(false);
            let kept = 0; try { if (prevUsers) kept = keepNewerCreds(appState.users, prevUsers); } catch (e) { }
            try { renderAll(); } finally { isApplyingRemote = false; }
            if (migrateAuth()) { saveState(true); renderAll(); }
            if (kept) { showToast('تم الاحتفاظ بكلمة المرور الأحدث على الجهاز'); saveState(); }
            setSyncUi();
        }

        function showToast(msg, type = 'success') {
            const c = document.getElementById('toast-container');
            const t = document.createElement('div');
            t.className = `pointer-events-auto border ${type === 'error' ? 'bg-red-950 border-red-600 text-red-200' : 'bg-panelbg border-gold text-white'} px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold flex items-center gap-2`;
            t.innerHTML = `<i class="fa-solid ${type === 'error' ? 'fa-circle-exclamation text-red-400' : 'fa-circle-check text-gold'}"></i><span>${msg}</span>`;
            c.appendChild(t);
            setTimeout(() => t.remove(), 3000);
        }

        function closeModal(id) { document.getElementById(id)?.classList.add('hidden'); }

        // AUTH
        const MGR_MIN = 6, CASH_MIN = 4, PIN_MAX = 12;
        const _K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
        function sha256b(msg) {
            let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a, h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
            const l = msg.length, nb = (l + 9 + 63) >> 6, buf = new Uint8Array(nb * 64); buf.set(msg); buf[l] = 0x80;
            const dv = new DataView(buf.buffer); dv.setUint32(nb * 64 - 4, (l * 8) >>> 0); dv.setUint32(nb * 64 - 8, Math.floor(l * 8 / 4294967296));
            const w = new Uint32Array(64);
            for (let o = 0; o < nb * 64; o += 64) {
                for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
                for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = (w[i - 16] + (((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3)) + w[i - 7] + (((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10))) | 0; }
                let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
                for (let i = 0; i < 64; i++) {
                    const t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + _K[i] + w[i]) | 0;
                    const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
                    h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
                }
                h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
            }
            const out = new Uint8Array(32), ov = new DataView(out.buffer); [h0, h1, h2, h3, h4, h5, h6, h7].forEach((x, i) => ov.setUint32(i * 4, x >>> 0)); return out;
        }
        const _hex = a => [...a].map(x => x.toString(16).padStart(2, '0')).join('');
        // نسخة سريعة من نفس الحساب (نفس النتيجة بالظبط) عشان الدخول ما يعلقش على الموبايل
        const _IV = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
        function _compress(H, w) {
            for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = (w[i - 16] + (((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3)) + w[i - 7] + (((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10))) | 0; }
            let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
            for (let i = 0; i < 64; i++) {
                const t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + _K[i] + w[i]) | 0;
                const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
                h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
            }
            H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
        }
        function hashPass(pass, salt) {
            const enc = new TextEncoder(), s = enc.encode(salt); let h = sha256b(enc.encode(salt + ':' + pass));
            if (s.length !== 32) { for (let i = 0; i < 20000; i++) { const m = new Uint8Array(32 + s.length); m.set(h); m.set(s, 32); h = sha256b(m); } return _hex(h); }
            const dv = new DataView(s.buffer, s.byteOffset, 32), sw = []; for (let i = 0; i < 8; i++) sw.push(dv.getUint32(i * 4));
            const hv = new DataView(h.buffer), H = new Int32Array(8), w = new Int32Array(64), hw = new Int32Array(8);
            for (let i = 0; i < 8; i++) hw[i] = hv.getUint32(i * 4);
            for (let n = 0; n < 20000; n++) {
                H.set(_IV); for (let i = 0; i < 8; i++) { w[i] = hw[i]; w[8 + i] = sw[i]; } _compress(H, w);
                w.fill(0); w[0] = 0x80000000 | 0; w[15] = 512; _compress(H, w); hw.set(H);
            }
            const out = new Uint8Array(32), ov = new DataView(out.buffer); for (let i = 0; i < 8; i++) ov.setUint32(i * 4, hw[i] >>> 0); return _hex(out);
        }
        function randBytes(n) { const a = new Uint8Array(n); if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a); else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); return a; }
        const setUserPass = (u, p) => { u.salt = _hex(randBytes(16)); u.passHash = hashPass(p, u.salt); u.pwdVer = Date.now(); delete u.password; delete u.pin; };
        // حماية الباسوردات من الرجوع لنسخة أقدم: بيانات الدخول (الباسورد وكود الاسترجاع) الأحدث هي اللي بتكسب دايماً، ومستحيل نسخة قديمة تغطّي عليها
        const CRED_KEYS = ['salt', 'passHash', 'recSalt', 'recHash', 'mustChange', 'pwdVer'];
        function keepNewerCreds(users, srcUsers) {
            let n = 0; if (!Array.isArray(users) || !Array.isArray(srcUsers)) return 0;
            users.forEach(u => { const p = srcUsers.find(x => x && x.id === u.id); if (!p || !p.passHash) return;
                if (p.mustChange && !p.recHash && u.passHash && !u.mustChange) return;   // باسورد افتراضي (لسه متغيّرش) مايكسبش قدام باسورد اتغيّر
                const pReal = !p.mustChange || !!p.recHash, uDef = !!u.mustChange && !u.recHash;   // الحقيقي (اتغيّر فعلًا) بيكسب قدام الافتراضي حتى لو تاريخه أقدم
                if ((p.pwdVer || 0) > (u.pwdVer || 0) || !u.passHash || (uDef && pReal && p.passHash !== u.passHash)) { CRED_KEYS.forEach(k => { if (p[k] === undefined) delete u[k]; else u[k] = p[k]; }); delete u.password; delete u.pin; n++; } });
            return n;
        }
        const checkUserPass = (u, p) => !!(u && u.passHash && u.salt) && hashPass(p, u.salt) === u.passHash;
        const isMgrUser = u => !!u && u.roleTitle === 'مدير';
        // المدير الأساسي (صاحب البرنامج): حساب واحد ثابت. باقي الناس مهما كان دورهم مش مدير أساسي.
        const masterId = () => ((appState.users || []).find(u => u.id === 'u-admin') || (appState.users || []).find(isMgrUser) || {}).id;
        const isMaster = u => !!u && u.id === masterId();
        const minPassLen = u => (u && u.roleTitle && u.roleTitle !== 'كاشير') ? MGR_MIN : CASH_MIN;
        function passProblem(p, u) {
            if (!/^\d+$/.test(p)) return 'الباسورد أرقام فقط';
            if (p.length < minPassLen(u)) return `الباسورد لازم يكون ${minPassLen(u)} أرقام على الأقل`;
            if (p.length > PIN_MAX) return `الباسورد أقصى حد ${PIN_MAX} رقم`;
            if (/^(\d)\1+$/.test(p) || '01234567890123456789'.includes(p) || '98765432109876543210'.includes(p)) return 'الباسورد سهل التخمين، اختار أرقام مش متتالية ولا متكررة';
            return '';
        }
        const REC_AL = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        const normRec = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        function makeRecovery(u) {
            const r = randBytes(16); let c = ''; r.forEach(x => { c += REC_AL[x % 32]; });
            u.recSalt = _hex(randBytes(16)); u.recHash = hashPass(c, u.recSalt);
            return c.match(/.{4}/g).join('-');
        }
        const checkRecovery = (u, code) => !!(u && u.recHash) && hashPass(normRec(code), u.recSalt) === u.recHash;

        let failedAttempts = 0, loginUserId = null;
        let lockedUntil = Number((() => { try { return localStorage.getItem('tommy_lku'); } catch (e) { return 0; } })()) || 0;
        // سجل محاولات الدخول الفاشلة على الجهاز، بيتنقل لسجل المراجعة أول ما حد يدخل بنجاح
        function noteFail() { try { const L = JSON.parse(localStorage.getItem('tb_fl') || '[]'), u = (appState.users || []).find(x => x.id === loginUserId); L.push({ n: u ? u.displayName : '?', t: getTodayISO() + ' ' + getTimeStr() }); localStorage.setItem('tb_fl', JSON.stringify(L.slice(-40))); } catch (e) { } }
        function flushFails() { try { const L = JSON.parse(localStorage.getItem('tb_fl') || '[]'); if (!L.length) return; localStorage.removeItem('tb_fl'); const by = {}; L.forEach(x => { by[x.n] = (by[x.n] || 0) + 1; }); logAudit('⚠ محاولات دخول فاشلة على الجهاز ده: ' + Object.keys(by).map(k => k + ' (' + by[k] + ')').join('، ') + ' - آخر محاولة ' + L[L.length - 1].t); showToast('⚠ كان فيه ' + L.length + ' محاولة دخول فاشلة على الجهاز ده (اتسجلت في سجل المراجعة)', 'error'); } catch (e) { } }
        function registerFail() {
            noteFail(); failedAttempts++;
            if (failedAttempts < 5) { showToast('اسم المستخدم أو كلمة المرور غير صحيحة', 'error'); return; }
            let lv = 0; try { lv = Number(localStorage.getItem('tommy_lk')) || 0; } catch (e) {}
            lv++; const secs = 30 * Math.pow(2, Math.min(lv - 1, 7));
            lockedUntil = Date.now() + secs * 1000; failedAttempts = 0;
            try { localStorage.setItem('tommy_lk', lv); localStorage.setItem('tommy_lku', lockedUntil); } catch (e) {}
            const msg = document.getElementById('pin-lock-msg'); msg.textContent = `محاولات خاطئة متكررة! تم القفل لمدة ${secs >= 60 ? Math.round(secs / 60) + ' دقيقة' : secs + ' ثانية'}.`; msg.classList.remove('hidden');
            setTimeout(() => msg.classList.add('hidden'), secs * 1000);
        }
        const clearFails = () => { failedAttempts = 0; try { localStorage.removeItem('tommy_lk'); localStorage.removeItem('tommy_lku'); } catch (e) {} };
        // شاشة الدخول: اسم مستخدم + كلمة مرور لكل المستخدمين (الاسم المحفوظ بس بيتحفظ على الجهاز لو "تذكرني" متعلّم)
        const APP_BRAND = 'Skyden', APP_TAGLINE = 'التطبيق الأفضل في إدارة صالونات الحلاقة', SUPPORT_WA = '201000746687';
        const loginFindUser = n => { n = String(n || '').trim().toLowerCase(); if (n.includes('@')) { let se = ''; try { se = String(localStorage.getItem('tb_sync_email') || '').toLowerCase(); } catch (e) { } return n === se && isSalonAcct(se) ? (appState.users || []).find(u => u.id === masterId()) : null; } return n ? (appState.users || []).find(u => String(u.username || '').toLowerCase() === n) : null; };
        function supportLink() {
            const n = ((appState.salonInfo && appState.salonInfo.name) || '').trim();
            const href = 'https://wa.me/' + SUPPORT_WA + '?text=' + encodeURIComponent('مرحباً، معاك صالون ' + (n || 'جديد') + '. أنا محتاج مساعدتك في البرنامج.');
            ['sup-wa', 'sup-btn'].forEach(i => { const a = document.getElementById(i); if (a) a.href = href; });
        }
        function renderLoginUsers() {
            const u = document.getElementById('lg-user'); if (!u) return;
            const b = document.getElementById('app-brand'); if (b) b.textContent = APP_BRAND;
            const t = document.getElementById('app-tagline'); if (t) t.textContent = APP_TAGLINE;
            try { supportLink(); } catch (e) { }
            const w = document.getElementById('lg-wa'); if (w) w.href = 'https://wa.me/' + SUPPORT_WA;
            const f = document.getElementById('wa-fab');
            if (f) { f.href = 'https://wa.me/' + SUPPORT_WA + '?text=' + encodeURIComponent('مرحباً، محتاج مساعدة في برنامج الصالون' + ((appState.salonInfo && appState.salonInfo.name) ? ' (' + appState.salonInfo.name + ')' : '')); f.classList.toggle('hidden', !currentUser); }
            try { u.placeholder = gateOn ? 'الإيميل' : 'اسم المستخدم'; u.setAttribute('aria-label', u.placeholder); u.setAttribute('inputmode', gateOn ? 'email' : 'text'); } catch (e) { }   // الجهاز لسه ما دخلش بحساب الصالون: الخانة دي للإيميل
            let last = ''; try { last = localStorage.getItem('tb_last_user') || ''; } catch (e) { }
            if (!u.value) u.value = last;
        }
        function lgToggle() { const p = document.getElementById('lg-pass'); if (p) p.type = p.type === 'password' ? 'text' : 'password'; }
        function clearPin() { const p = document.getElementById('lg-pass'); if (p) { p.value = ''; p.type = 'password'; } }
        let loginBusy = false;
        function submitLogin() {
            if (gateOn) {   // جهاز جديد: اسم المستخدم + كلمة المرور بيربطوا الجهاز بحساب الصالون على السحابة
                const un = (document.getElementById('lg-user').value || '').trim(), pw = document.getElementById('lg-pass').value || '';
                if (!un || !pw) { showToast('اكتب الإيميل وكلمة المرور', 'error'); return; }
                gateLinkWith(un, pw); return;
            }
            if (loginBusy) return;
            if (Date.now() < lockedUntil) { showToast('الدخول مقفول مؤقتاً، استنى شوية', 'error'); return; }
            const un = (document.getElementById('lg-user').value || '').trim(), typed = document.getElementById('lg-pass').value || '';
            if (!un || !typed) { showToast('اكتب اسم المستخدم وكلمة المرور', 'error'); return; }
            const user = loginFindUser(un); loginUserId = user ? user.id : null;
            const rem = document.getElementById('lg-rem'), keep = !!(rem && rem.checked);
            clearPin(); loginBusy = true;
            const m = document.getElementById('pin-lock-msg'); if (m) { m.textContent = 'جاري التحقق...'; m.classList.remove('hidden'); m.classList.replace('text-red-400', 'text-gray-400'); }
            setTimeout(() => {
                let ok = false;
                try { ok = user ? checkUserPass(user, typed) : (checkUserPass({ salt: '00', passHash: '00' }, typed), false); } catch (e) { ok = false; } finally { loginBusy = false; if (m) { m.classList.add('hidden'); m.classList.replace('text-gray-400', 'text-red-400'); } }
                if (!ok) { registerFail(); return; }
                clearFails();
                try { keep ? localStorage.setItem('tb_last_user', user.username) : localStorage.removeItem('tb_last_user'); } catch (e) { }
                if (user.mustChange) forcePassChange(user, () => completeLogin(user)); else completeLogin(user);
            }, 30);
        }

        // ---- password change / recovery screens ----
        function secModal(title, html, okText, onOk, onCancel) {
            document.getElementById('sec-box')?.remove();
            const d = document.createElement('div'); d.id = 'sec-box'; d.className = 'fixed inset-0 z-[300] bg-black/85 flex items-center justify-center p-4';
            d.innerHTML = `<div class="bg-panelbg border border-bordergold rounded-2xl max-w-sm w-full p-5 space-y-3 text-sm"><h3 class="font-black text-gold">${title}</h3>${html}<div class="grid ${onCancel ? 'grid-cols-2' : 'grid-cols-1'} gap-2"><button type="button" id="sec-ok" class="bg-gold text-black font-black py-2.5 rounded-xl">${okText}</button>${onCancel ? '<button type="button" id="sec-no" class="bg-darkbg border border-bordergold text-gray-300 font-bold py-2.5 rounded-xl">رجوع</button>' : ''}</div></div>`;
            document.body.appendChild(d);
            d.querySelector('#sec-ok').onclick = () => { if (onOk(d) !== false) d.remove(); };
            if (onCancel) d.querySelector('#sec-no').onclick = () => { d.remove(); onCancel(); };
            const i = d.querySelector('input'); if (i) i.focus();
        }
        const _pi = (id, ph) => `<input id="${id}" type="password" inputmode="numeric" maxlength="${PIN_MAX}" autocomplete="off" dir="ltr" placeholder="${ph}" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-gold font-black tracking-widest text-center">`;
        function showRecoveryCode(code, then) {
            secModal('كود الاسترجاع', `<p class="text-gray-300 leading-relaxed text-xs">ده الكود اللي يفتح لك البرنامج لو نسيت الباسورد. اكتبه على ورقة واحفظها في مكان آمن بره الصالون. <b class="text-red-400">مش هيظهر تاني</b>، وأي كود قديم بيبطل.</p><div dir="ltr" class="bg-darkbg border border-gold rounded-xl py-3 text-center font-mono font-black text-lg tracking-widest text-gold select-all">${code}</div><button type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText('${code}').then(()=>showToast('تم النسخ'))" class="w-full bg-darkbg border border-bordergold text-gray-200 font-bold py-2 rounded-xl text-xs">نسخ الكود</button>`, 'كتبته وحفظته', () => { if (then) then(); });
        }
        function forcePassChange(user, done) {
            const mg = isMgrUser(user);
            secModal('لازم تغيّر كلمة المرور', `<p class="text-gray-300 text-xs leading-relaxed">كلمة المرور الحالية قديمة أو ضعيفة. اختار كلمة جديدة ${minPassLen(user)} أرقام على الأقل، من غير تكرار أو تسلسل.</p>${_pi('sp1', 'كلمة المرور الجديدة')}${_pi('sp2', 'اكتبها تاني للتأكيد')}`, 'حفظ ودخول', d => {
                const a = d.querySelector('#sp1').value, b = d.querySelector('#sp2').value, pr = passProblem(a, user);
                if (pr) { showToast(pr, 'error'); return false; }
                if (a !== b) { showToast('الكلمتين مش متطابقتين', 'error'); return false; }
                setUserPass(user, a); user.mustChange = false; const code = mg ? makeRecovery(user) : null;
                currentUser = user; logAudit(`تغيير كلمة مرور ${user.displayName}`); currentUser = null; saveState();
                if (code) setTimeout(() => showRecoveryCode(code, done), 50); else setTimeout(done, 50);
            }, () => {});
        }
        function resetByEmail(em) {
            em = String(em || '').trim().toLowerCase();
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { showToast('اكتب الإيميل اللي سجّلت بيه', 'error'); return; }
            if (typeof firebase === 'undefined' || !firebase.auth) { showToast('لا يوجد اتصال بالإنترنت حاليًا', 'error'); return; }
            try { if (!firebase.apps.length) firebase.initializeApp(firebaseConfig); } catch (e) { }
            firebase.auth().sendPasswordResetEmail(em).then(() => secModal('اتبعت الرابط', '<p class="text-gray-300 text-xs leading-relaxed">لو الإيميل مسجّل عندنا هيوصلك رابط لتغيير كلمة المرور. بص في الوارد وفي رسائل السبام. بعد ما تغيّرها ادخل بالإيميل والكلمة الجديدة.</p>', 'تمام', () => true), () => { showToast('تعذر الإرسال. جرّب بعد شوية', 'error'); });
        }
        function forgotPassword() {
            if (gateOn) { const v = (document.getElementById('lg-user').value || '').trim(); if (v.includes('@')) { resetByEmail(v); } else { showToast('اكتب الإيميل اللي سجّلت بيه في خانة اسم المستخدم، وبعدين دوس نسيت', 'error'); } return; }
            if (typeof bpSid === 'function' && bpSid() !== '' && !gateOn) {   // صالون بإيميل: الاسترجاع بالإيميل بس
                let se = ''; try { se = localStorage.getItem('tb_sync_email') || ''; } catch (e) { }
                if (se) { const u = loginFindUser(document.getElementById('lg-user').value); if (!u || u.id === masterId()) { resetByEmail(se); return; } }
            }
            const user = loginFindUser(document.getElementById('lg-user').value); loginUserId = user ? user.id : null;
            if (!user) { showToast('اكتب اسم المستخدم الأول. كود الاسترجاع للمدير بس', 'error'); return; }
            if (!isMgrUser(user) || !user.recHash) { showToast('لا يوجد كود استرجاع لهذا الحساب. اطلب من المدير تغيير كلمة المرور', 'error'); return; }
            secModal('استرجاع كلمة المرور', `<p class="text-gray-300 text-xs leading-relaxed">اكتب كود الاسترجاع اللي كتبته على الورقة، وبعدها اختار كلمة جديدة.</p><input id="sr0" dir="ltr" autocomplete="off" placeholder="XXXX-XXXX-XXXX-XXXX" class="w-full bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-gold font-mono font-black tracking-widest text-center uppercase">${_pi('sr1', 'كلمة المرور الجديدة')}${_pi('sr2', 'اكتبها تاني للتأكيد')}`, 'تأكيد', d => {
                if (Date.now() < lockedUntil) { showToast('الدخول مقفول مؤقتاً، استنى شوية', 'error'); return false; }
                if (!checkRecovery(user, d.querySelector('#sr0').value)) { registerFail(); return false; }
                const a = d.querySelector('#sr1').value, b = d.querySelector('#sr2').value, pr = passProblem(a, user);
                if (pr) { showToast(pr, 'error'); return false; }
                if (a !== b) { showToast('الكلمتين مش متطابقتين', 'error'); return false; }
                clearFails(); setUserPass(user, a); user.mustChange = false; const code = makeRecovery(user);
                logAudit('استرجاع كلمة مرور المدير بكود الاسترجاع'); saveState(); setTimeout(() => showRecoveryCode(code, () => showToast('تم تغيير كلمة المرور، سجّل الدخول')), 50);
            }, () => {});
        }

        function migrateAuth() {
            let ch = false;
            if (appState.authVersion !== 2 && appState.authVersion !== 3 && !(appState.users || []).some(u => u.passHash)) {   // ترحيل قديم: فقط إذا لم توجد أي كلمة مرور مشفَّرة على الإطلاق
                const old = appState.users || [], A = p => Object.assign({ pos: true, invoices: true, clients: true, editInvoices: false, reports: false, catalog: false, barbers: false, attendance: true, finance: false, drawer: false, endShift: true, users: false, settings: false }, p || {});
                const isMgr = u => u.id === 'u-admin' || u.roleTitle === 'مدير' || u.username === 'admin';
                const mOld = old.find(isMgr) || {};
                const mgr = Object.assign({}, mOld, { id: mOld.id || 'u-admin', displayName: 'المدير', roleTitle: 'مدير', username: 'admin', password: '8800', permissions: { pos: true, invoices: true, clients: true, editInvoices: true, reports: true, catalog: true, barbers: true, attendance: true, finance: true, drawer: true, endShift: true, bookings: true, archive: true, users: true, settings: true } });
                const c1 = { id: 'u-cashier1', displayName: 'كاشير 1', roleTitle: 'كاشير', username: 'cashier1', password: '1111', permissions: A() };
                const c2 = { id: 'u-cashier2', displayName: 'كاشير 2', roleTitle: 'كاشير', username: 'cashier2', password: '2222', permissions: A() };
                const others = old.filter(u => !isMgr(u) && !['u-omar', 'u-sara', 'u-cashier1', 'u-cashier2'].includes(u.id));
                appState.users = [mgr, c1, c2].concat(others); ch = true;
            }
            (appState.users || []).forEach(u => {
                if (u.password !== undefined && !u.passHash) { const p = String(u.password); setUserPass(u, p); u.pwdVer = 0; u.mustChange = !!passProblem(p, u); ch = true; }   // باسورد افتراضي/قديم: pwdVer=0 عشان عمره ما يكسب قدام باسورد اتغيّر فعلًا
                else if (u.password !== undefined || u.pin !== undefined) { delete u.password; delete u.pin; ch = true; }
            });
            if (appState.authVersion !== 3) { appState.authVersion = 3; ch = true; }
            return ch;
        }
        if (migrateAuth()) saveState(true);

        function completeLogin(user) {
            if (user.permissions) { if (user.permissions.drawer === undefined) user.permissions.drawer = isMgrUser(user); }
            try { const u0 = appState.users.find(x => x.id === user.id); if (u0 && isMaster(u0)) { ['invDelete','finEdit','pos','invoices','clients','editInvoices','reports','catalog','barbers','attendance','drawer','endShift','bookings','finance','users','settings','archive','partners'].forEach(k => { u0.permissions = u0.permissions || {}; u0.permissions[k] = true; }); user.permissions = u0.permissions; } else if (u0) { u0.permissions = u0.permissions || {}; if (u0.permissions.bookings === undefined) u0.permissions.bookings = !!u0.permissions.pos; if (u0.permissions.archive === undefined) u0.permissions.archive = false; if (u0.permissions.endShift === undefined) u0.permissions.endShift = !!u0.permissions.pos; user.permissions = u0.permissions; } } catch (e) { }
            currentUser = user; try { ensureShift(); } catch (e) { }
            try { logAudit('تسجيل دخول: ' + user.displayName); flushFails(); if (typeof saveState === 'function') saveState(true); } catch (e) { }
            document.getElementById('auth-screen').classList.add('hidden');
            document.getElementById('main-app').classList.remove('hidden');
            document.getElementById('header-user-badge').textContent = `${user.displayName} • ${user.roleTitle}`;

            let firstTab = null;
            document.querySelectorAll('.nav-btn').forEach(btn => {
                const perm = btn.getAttribute('data-perm');
                if (user.permissions && (user.permissions[perm] || user.permissions[btn.getAttribute('data-perm2')])) {
                    btn.classList.remove('hidden');
                    if (!firstTab && !(perm === 'partners' && !partnersOn())) firstTab = perm;
                } else {
                    btn.classList.add('hidden');
                }
            });

            renderAll();
            if (firstTab) switchTab(firstTab);
            try { alOnLogin(); } catch (e) { }
        }

        function logoutUser() {
            currentUser = null; clearPin(); renderLoginUsers();
            document.getElementById('main-app').classList.add('hidden');
            document.getElementById('auth-screen').classList.remove('hidden');
        }

        // ---- ميزات اختيارية (الشركاء): مقفولة افتراضياً وبتتفتح بكود تفعيل من صاحب البرنامج ----
        const FEAT_SALT = 'tb-feat-1', FEAT_HASH = '43371b57767b552c75ca6416fa9109b9572829fac5ae0148a4b04615d77ad642';
        const partnersOn = () => true;
        let featFails = 0, featLock = 0;
        function applyFeatures() {
            const on = partnersOn(); document.body.classList.toggle('no-partners', !on);
            const cb = document.getElementById('perm-partners'), lb = cb && cb.closest('label'); if (lb) lb.classList.toggle('hidden', !on);
            const o = document.querySelector('#edit-user-role option[value="شريك"]'); if (o) { o.hidden = !on; o.disabled = !on && o.value !== document.getElementById('edit-user-role').value; }
            const rc = document.getElementById('set-pt-reset-card'); if (rc) rc.classList.toggle('hidden', !on);
            try { applyFeat(); } catch (e) { }
            renderFeatureCard();
        }
        function renderFeatureCard() {
            const el = document.getElementById('set-feat-card'); if (!el) return;
            const on = partnersOn(), mst = isMaster(currentUser);
            el.innerHTML = `<div class="flex items-center gap-2"><span class="ic-fx"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5"/><path d="M17 11a3 3 0 1 0 0-6M21 20c0-2.5-1.8-4-4-4.6"/></svg></span><h3 class="text-sm font-black text-gold">ميزة الشركاء (حساب التأسيس والتحويلات)</h3></div>
                <p class="text-gray-300 leading-relaxed">الحالة: <b class="${on ? 'text-emerald-400' : 'text-gray-400'}">${on ? 'مفعّلة' : 'مقفولة'}</b>. ${on ? 'لو أخفيتها بياناتها بتفضل محفوظة وتقدر ترجّعها بالكود.' : 'الميزة دي لحسابات الشركاء بس، وبتتفعّل بكود من صاحب البرنامج.'}</p>
                ${!mst ? '<p class="text-gray-500">المدير الأساسي بس هو اللي يتحكم فيها.</p>' : on
                    ? '<button type="button" onclick="featHidePartners()" class="w-full bg-darkbg border border-bordergold text-gray-300 font-bold py-2.5 rounded-xl">إخفاء الشركاء</button>'
                    : '<div class="grid grid-cols-3 gap-2"><input id="feat-code" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="كود التفعيل" class="col-span-2 bg-darkbg border border-bordergold rounded-xl px-3 py-2 text-gold font-black tracking-widest text-center"><button type="button" onclick="featActivate()" class="bg-gold text-black font-black rounded-xl">تفعيل</button></div>'}`;
        }
        function featActivate() {
            if (!isMaster(currentUser)) { showToast('المدير الأساسي بس', 'error'); return; }
            if (Date.now() < featLock) { showToast('محاولات كتير غلط، استنى دقيقة', 'error'); return; }
            const v = String((document.getElementById('feat-code') || {}).value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
            if (!v) { showToast('اكتب كود التفعيل', 'error'); return; }
            if (hashPass(v, FEAT_SALT) !== FEAT_HASH) {
                featFails++; if (featFails >= 5) { featFails = 0; featLock = Date.now() + 60000; }
                logAudit('محاولة تفعيل الشركاء بكود غلط'); saveState(); showToast('الكود غلط', 'error'); return;
            }
            featFails = 0; appState.features = Object.assign({}, appState.features, { partners: true });
            logAudit('تفعيل ميزة الشركاء'); saveState(); applyFeatures(); try { renderAll(); } catch (e) { } showToast('تم تفعيل الشركاء');
        }
        function featHidePartners() {
            if (!isMaster(currentUser)) { showToast('المدير الأساسي بس', 'error'); return; }
            askBox('إخفاء الشركاء', '<p class="text-gray-200 text-xs leading-relaxed">التاب هيختفي من البرنامج كله، وبيانات الشركاء هتفضل محفوظة. ترجّعه بكود التفعيل.</p>', () => {
                appState.features = Object.assign({}, appState.features, { partners: false });
                logAudit('إخفاء ميزة الشركاء'); saveState(); applyFeatures();
                const first = [...document.querySelectorAll('.nav-btn')].find(b => !b.classList.contains('hidden') && b.getAttribute('data-perm') !== 'partners'); if (first) switchTab(first.getAttribute('data-perm'));
            }, 'إخفاء');
        }

        function switchTab(tabId) {
            if (tabId === 'partners' && !partnersOn()) return;
            if (currentUser && currentUser.permissions && !currentUser.permissions[tabId === 'products' ? 'catalog' : tabId === 'queue' ? 'pos' : tabId] && !(tabId === 'finance' && currentUser.permissions.drawer)) {
                showToast('غير مصرح لك بالدخول لهذه الشاشة', 'error');
                return;
            }
            document.querySelectorAll('.view-section').forEach(s => s.classList.add('hidden'));
            document.querySelectorAll('.nav-btn').forEach(b => {
                b.className = 'nav-btn px-3.5 py-2 rounded-xl text-xs font-bold text-gray-300 hover:text-gold transition whitespace-nowrap shrink-0' + ((currentUser && currentUser.permissions && !currentUser.permissions[b.getAttribute('data-perm')] && !currentUser.permissions[b.getAttribute('data-perm2')]) ? ' hidden' : '');
            });
            document.getElementById(`view-${tabId}`)?.classList.remove('hidden');
            const activeBtn = document.getElementById(`tab-${tabId}`);
            if (activeBtn) {
                activeBtn.className = 'nav-btn px-3.5 py-2 rounded-xl text-xs font-black bg-gold text-black transition whitespace-nowrap shrink-0';
                activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            }
            document.getElementById('mobile-pos-bar').classList.toggle('hidden', tabId !== 'pos');
        }
