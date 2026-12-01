بناء تطبيق الكمبيوتر (ويندوز) وتطبيق الأندرويد
1) افتح GitHub > Actions
2) اختار "Build Windows app" > Run workflow  (وبعدها "Build Android app")
3) استنى 5-10 دقايق، افتح التشغيلة الخضرا، ونزّل الملف من Artifacts
4) ويندوز: شغّل ملف .exe واتثبت. أندرويد: انقل الـ APK للموبايل وثبّته (اسمح بالتثبيت من مصدر خارجي).
النسخ الاحتياطي بيشتغل لوحده: ويندوز في Documents\SalonBackup (تقدر تغيّره من الإعدادات)، أندرويد في Documents/SalonBackup.
التطبيقين بيفتحوا الموقع الأونلاين، فأي تحديث بيوصل لوحده.
لو رابط الموقع مختلف غيّره في native/desktop/main.js و native/mobile/capacitor.config.json
