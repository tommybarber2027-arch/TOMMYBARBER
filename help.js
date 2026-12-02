// مركز المساعدة: أسئلة شائعة جاهزة عن كل ميزات البرنامج، شغال بالكامل بدون إنترنت ومن غير أي اشتراك.
(function () {
    const FAQ = [
        { c: 'الحجوزات والحجز الأونلاين', q: 'إزاي أفعّل رابط الحجز الأونلاين للعملاء؟', a: 'من تبويب <b>«الحجوزات»</b> هتلاقي زرار يدّيك رابط خاص بصالونك (صفحة حجز باسمك). انسخ اللينك وابعته لعملائك على واتساب أو حطه في البايو بتاع السوشيال ميديا، وأي حجز يعمله العميل هيظهرلك فورًا في نفس التبويب.' },
        { c: 'الحجوزات والحجز الأونلاين', q: 'إزاي أقبل أو أرفض حجز جديد وصلني؟', a: 'الحجوزات الجديدة بتظهر في تبويب «الحجوزات» بعلامة مميزة. دوس على الحجز هتلاقي خيار قبول أو رفض، ولو قبلته بيتحول تلقائي لموعد في جدولك.' },
        { c: 'فاتورة جديدة (الكاشير)', q: 'إزاي أعمل فاتورة جديدة لعميل؟', a: 'من تبويب <b>«فاتورة جديدة»</b>: اختار المصفف الأول، بعدين اختار القسم والخدمة اللي هيعملها العميل، وفي الآخر دوس إتمام البيع وهيتسجل في الفواتير تلقائي.' },
        { c: 'فاتورة جديدة (الكاشير)', q: 'أقدر أضيف منتج (مش خدمة) على الفاتورة؟', a: 'آه، لو عندك منتجات مضافة في «الخدمات والأسعار» بتبان جنب الخدمات في نفس شاشة الفاتورة، تقدر تضيفها للفاتورة زي أي خدمة عادي.' },
        { c: 'الفواتير', q: 'إزاي أرجع أشوف فاتورة قديمة أو أطبعها تاني؟', a: 'من تبويب <b>«الفواتير»</b> هتلاقي كل الفواتير اللي اتعملت، تقدر تدور بالتاريخ أو باسم العميل، وتدوس على أي فاتورة لعرضها أو طباعتها أو عمل استرجاع لها.' },
        { c: 'العملاء', q: 'البرنامج بيحفظ بيانات العملاء وتاريخ زياراتهم؟', a: 'آه، كل عميل بيعمل فاتورة أو حجز بيتسجل تلقائي في تبويب <b>«العملاء»</b>، وتقدر تدخل على ملفه تشوف كل زياراته وفلوسه قبل كده.' },
        { c: 'الانتظار', q: 'إيه فايدة تبويب «الانتظار»؟', a: 'بيساعدك تنظم دور العملاء اللي واصلين الصالون ولسه مادخلوش على الكرسي، فتعرف مين الدور عليه بالظبط من غير لخبطة.' },
        { c: 'الحضور', q: 'إزاي أسجل حضور وانصراف الموظفين؟', a: 'من تبويب <b>«الحضور»</b> كل موظف يقدر يسجل حضوره وانصرافه بضغطة، والبرنامج بيحسب لك ساعات شغله تلقائي.' },
        { c: 'ملخص اليوم والحسابات', q: 'إزاي أعرف مكسب اليوم أو الشهر؟', a: 'تبويب <b>«ملخص اليوم»</b> بيوريك إجمالي المبيعات والفواتير والخدمات الأكتر طلبًا في نفس اليوم. ولو عايز تفاصيل مالية أعمق (مصروفات، سحب من الدرج، إلخ) هتلاقيها في تبويب «الحسابات».' },
        { c: 'ملخص اليوم والحسابات', q: 'إزاي أسجل مصروف (زي فاتورة كهرباء مثلًا)؟', a: 'من تبويب <b>«الحسابات»</b> فيه زرار لإضافة مصروف، تكتب المبلغ والسبب وبيتخصم من إجمالي الصافي تلقائي.' },
        { c: 'الخدمات والأسعار', q: 'إزاي أضيف خدمة جديدة أو أغيّر سعر خدمة موجودة؟', a: 'من تبويب <b>«الخدمات والأسعار»</b> تقدر تضيف قسم جديد (زي «حلاقة» أو «عناية بالبشرة»)، وتضيف خدمات جواه بالاسم والسعر، أو تدوس على أي خدمة موجودة عشان تعدل سعرها.' },
        { c: 'الفريق', q: 'إزاي أضيف مصفف/موظف جديد؟', a: 'من تبويب <b>«الفريق»</b> دوس على إضافة عضو جديد واكتب اسمه، وتقدر تحدد الخدمات اللي بيقدملها عشان تبان له بس وقت الفاتورة.' },
        { c: 'المستخدمون والصلاحيات', q: 'أقدر أدّي موظف دخول على البرنامج بدون ما يشوف كل حاجة؟', a: 'آه بالظبط، من تبويب <b>«المستخدمون»</b> تقدر تعمل حساب جديد للموظف وتحدد بالظبط التبويبات اللي يقدر يشوفها أو يستخدمها (زي الكاشير بس من غير الحسابات مثلًا).' },
        { c: 'النسخ الاحتياطي والبيانات', q: 'بياناتي محفوظة فين؟ هل ممكن تضيع؟', a: 'كل بياناتك بتتزامن تلقائي مع سيرفر آمن أول ما يكون فيه إنترنت، فحتى لو البرنامج اتقفل أو الجهاز اتغير، بياناتك بترجع تاني لما تسجل دخول بنفس الحساب. وفي تبويب «الإعدادات» تقدر كمان تاخد نسخة احتياطية يدوية لو حبيت.' },
        { c: 'الاشتراك والتجديد', q: 'إزاي أجدد اشتراكي؟', a: 'هتلاقي عداد صغير فوق بيوريك كام يوم باقي في اشتراكك، دوس عليه أو دوس على «تواصل معنا» بالواتساب تحت شاشة الدخول وهيتم التجديد في دقايق.' },
        { c: 'عام', q: 'البرنامج بياخد تحديثات لوحده؟', a: 'آه، لو بتستخدم الموقع من المتصفح بيتحدث لوحده أول ما تفتحه. ولو عندك تطبيق الموبايل أو الويندوز، البرنامج بيتأكد من وجود تحديث ويحمّله ويثبته لوحده من غير ما تعمل حاجة.' },
        { c: 'عام', q: 'محتاج مساعدة شخصية أو عندي مشكلة مش لاقيلها حل هنا؟', a: 'تقدر تتواصل معانا مباشرة على واتساب من زرار «تواصل معنا» الموجود تحت شاشة تسجيل الدخول، وهنرد عليك في أقرب وقت.' }
    ];

    window.helpOpen = function () {
        helpClose();
        const d = document.createElement('div'); d.id = 'help-modal';
        d.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:16px';
        d.onclick = e => { if (e.target === d) helpClose(); };

        const groups = {};
        FAQ.forEach(it => { (groups[it.c] = groups[it.c] || []).push(it); });

        let listHtml = '';
        Object.keys(groups).forEach(cat => {
            listHtml += '<div class="help-cat" style="margin-bottom:14px">'
                + '<div style="color:#e8c766;font-weight:900;font-size:12px;margin-bottom:6px">' + cat + '</div>';
            groups[cat].forEach((it, idx) => {
                const id = 'hq-' + cat.length + '-' + idx;
                listHtml += '<div class="help-item" data-q="' + (it.q + ' ' + it.a).replace(/"/g, '&quot;').toLowerCase() + '" style="border:1px solid #352c17;border-radius:12px;margin-bottom:7px;overflow:hidden">'
                    + '<button type="button" onclick="helpToggle(\'' + id + '\')" style="width:100%;text-align:right;background:#1b170f;color:#f0e6c8;border:0;padding:10px 12px;font-size:13px;font-weight:700;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px">'
                    + '<span>' + it.q + '</span><span id="' + id + '-ic" style="color:#9a8f73;flex-shrink:0">+</span></button>'
                    + '<div id="' + id + '" style="display:none;padding:10px 12px;font-size:12.5px;line-height:1.9;color:#c9bfa6;background:#141109">' + it.a + '</div>'
                    + '</div>';
            });
            listHtml += '</div>';
        });

        d.innerHTML = '<div style="background:#15130f;border:1px solid #6b5420;border-radius:20px;max-width:480px;width:100%;max-height:85vh;display:flex;flex-direction:column;direction:rtl;text-align:right">'
            + '<div style="padding:18px 18px 10px;flex-shrink:0">'
            + '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">'
            + '<div style="color:#e8c766;font-weight:900;font-size:16px">مساعدة وأسئلة شائعة</div>'
            + '<button type="button" onclick="helpClose()" style="background:none;border:0;color:#9a8f73;font-size:20px;line-height:1;cursor:pointer">×</button>'
            + '</div>'
            + '<input id="help-search" type="text" placeholder="دور على سؤالك هنا..." oninput="helpFilter(this.value)" style="width:100%;background:#0e0c08;border:1px solid #352c17;border-radius:10px;padding:9px 12px;font-size:13px;color:#fff;outline:none">'
            + '</div>'
            + '<div id="help-list" style="overflow-y:auto;padding:4px 18px 18px">' + listHtml + '</div>'
            + '</div>';
        document.body.appendChild(d);
    };

    window.helpClose = () => { const d = document.getElementById('help-modal'); if (d) d.remove(); };

    window.helpToggle = function (id) {
        const box = document.getElementById(id), ic = document.getElementById(id + '-ic');
        if (!box) return;
        const open = box.style.display !== 'none';
        box.style.display = open ? 'none' : 'block';
        if (ic) ic.textContent = open ? '+' : '−';
    };

    window.helpFilter = function (val) {
        const q = (val || '').trim().toLowerCase();
        document.querySelectorAll('#help-list .help-item').forEach(el => {
            el.style.display = !q || (el.dataset.q || '').includes(q) ? '' : 'none';
        });
        document.querySelectorAll('#help-list .help-cat').forEach(cat => {
            const anyVisible = Array.from(cat.querySelectorAll('.help-item')).some(el => el.style.display !== 'none');
            cat.style.display = anyVisible ? '' : 'none';
        });
    };
})();
