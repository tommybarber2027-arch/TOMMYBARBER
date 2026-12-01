# Fingo Salon (TOMMY BARBER) — project memory for Claude

Read this first. It is the hand-off from a long working session (2026-11 → 2026-12-01). The owner is **Fady** (فادي سعد), Egyptian, brand **Fingo Soft** (fingosoft.com). He speaks Egyptian Arabic and wants replies in Egyptian Arabic.

## How Fady wants to work
- He wants Claude to **do the steps itself** (GitHub, Cloudflare, Firebase, workflow runs, via the browser) and not hand him instructions ("ريّحني أنا"). He has explicitly granted that.
- **Zero tolerance for data loss.** Every data-loss incident must be fixed at the root, not patched. He is selling this app to other salons, so a bug that corrupts a customer's data is a business problem.
- He often works late/asleep: finish, verify, then report briefly. Say plainly what was NOT tested. Don't claim a fix works on a device you could not try.
- He decided: keep the name «Fingo Salon» / link `salon.fingosoft.com` (he considered dropping "soft" but a new domain costs money, so no). Do not change the domain again casually: every origin change makes every device a "new device" again.

## What the app is
Arabic RTL salon POS, a **vanilla-JS single-page app** (no framework), static files on **GitHub Pages**, repo `tommybarber2027-arch/TOMMYBARBER`, branch `main`, custom domain **https://salon.fingosoft.com** (CNAME file in repo, HTTPS enforced, Cloudflare DNS "DNS only", Firebase Authorized domains includes it).
- Data: one big JSON `appState` in localStorage + Firebase Realtime Database (project `tommy-barber`). Cloud node for the owner's salon: `CLOUD_NODE='tommy_barber_v8'`; new self-registered salons live under `salons/<uid>`.
- Two auth layers: (1) Firebase cloud account (email, or salon name mapped to an internal email) via `resolveLogin`; (2) in-app users (admin/cashiers…) with salted SHA-256 `passHash`, `pwdVer`, `mustChange`, recovery code (`recHash`).
- Main files: `core.js` (state, sync, auth, gate/login), `index.html`, `sw.js` (network-first service worker, cache name `tommy-vNNN`), `backup.js` (cloud backups), `localbk.js` (device-folder + native backup bridge), `signup.js` (registration + «الصالونات المسجّلة» activation tab), `trial.js` (waiting/lock screens for new salons), `keep.js` (stay-logged-in in native apps, download modal), `update.js` (update bar), `photos.js`, `admin.html` (owner admin page), `book.html`/`bookpage.js` (public booking page).
- Native wrappers in `native/`: `desktop/` (Electron, Windows installer) and `mobile/` (Capacitor, Android APK). Both just load `https://salon.fingosoft.com/` (`URL_APP` in `native/desktop/main.js`, `server.url` + `allowNavigation` in `native/mobile/capacitor.config.json`). iPhone = install instructions only. GitHub Actions `build-windows.yml` / `build-android.yml` (workflow_dispatch) build and commit the installers to `downloads/` (`Fingo-Salon-Setup.exe`, `Fingo-Salon.apk`); download links in `keep.js`/`download.html` use versioned names + `?v=` cache-busting. Debug-signed APK: each build has a different key, so users must uninstall the old app before installing a new one.

## Sync / data-safety design (read before touching `core.js` sync or `backup.js`)
- `pushCloud()` is the ONLY writer of the whole node. Guards: never from a virgin device or a device that has **never pulled** (`startedVirgin || neverPulled()`, flag `tb_pulled`); pre-check that the cloud `_ts` isn't newer than `tb_base`; `appVer` stamp (rules reject too-old builds).
- `onRemote`/`applyRemote`: a never-pulled device **only takes the cloud copy** (no merge, no push).
- Credentials: `migrateAuth` gives default/plaintext passwords `pwdVer = 0`; `keepNewerCreds` never lets a default (`mustChange` and no `recHash`) beat a real changed password. Old bug: defaults were stamped `Date.now()` and overwrote real passwords back to **8800** (admin default).
- Backups: per-invoice mirror `invoices_s/<uid>/<id>` (+ «رجّع الفواتير الناقصة» button); daily snapshot `backups_s/<uid>/<YYYY-MM-DD>` written ONCE per day (never overwritten; old bug destroyed the good one from fresh devices); `before-<day>`; hourly rolling `h-<date>-<hh>` (keep last 48); `pre-restore-*` taken before any restore. Restoring a backup keeps the **current** users/passwords.
- All stored text goes through `sanitizeDeep` (`<`, `>`, `"` replaced) on load/save/sync — added after a real stored-XSS finding (barber names were rendered unescaped in many templates). Prefer `esc()` in new templates anyway.
- Previous incidents (all root-caused and guarded): password overwritten after linking the desktop app (`ownerPassSync`, now disabled); data regressed to an old copy (`migrateOld` pushing OLD_NODE, now toast-only); new origin/device overwriting cloud with default state; backup restore bringing back 8800.

## Release routine
Bump all of: `APP_BUILD` in `core.js`, the text «نسخة 12.NN» in `index.html`, `?v=` on assets if needed, and the cache name `tommy-vNNN` in `sw.js`. Test locally with Playwright (serve with `python3 -m http.server`, block `gstatic.com` to stub Firebase, use a context with `serviceWorkers:'block'`), then `git add -A && git commit && git pull --rebase origin main && git push origin HEAD:main`. Pages redeploys in ~1 min; devices pick it up via the update bar (`update.js`). Current: **APP_BUILD 140, «نسخة 12.21»**.
Commit footer used so far: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` + the session link if one exists.

## Current state (2026-12-01)
Done today: domain move to `salon.fingosoft.com` (+HTTPS, Firebase, apps rebuilt); first-screen login = username+password with «إنشاء حساب جديد» and «تحميل التطبيق»; separate «تحميل التطبيق» card in Settings (not inside Support); manual activation tab (week/month/2 months/year/permanent/stop) **plus delete salon again** (type «حذف»; can't delete your own account); roles renamed «مصفف شعر»/«مساعد»; neutral default name «صالوني» and no owner phone/address in defaults for new salons; password/restore/snapshot/XSS fixes above.

## Open items / next steps
1. **Firebase rules** (not applied yet, needs Fady's OK): reject any write to the salon node whose `_ts` is older than the stored one. Strongest protection against stale clients. Test carefully: a wrong rule can stop sync on every device.
2. **Android app unverified on a real phone.** Fady saw Chrome opening instead of the in-app WebView with the *old* APK (server.url was the old github.io URL that redirects). The new APK is built with `salon.fingosoft.com` + `allowNavigation`; confirm with him. If it still fails, change how the app launches instead of tuning config.
3. Fady lost, on 2026-12-01 morning, the rename «زيكو» and his uploaded barber photos (no cloud snapshot existed from that window). He was told to retype/re-upload. Invoices are recoverable from the per-invoice mirror.
4. Salon deletion UI not tested against live Firebase; test on a throwaway salon.
5. Not done / ideas: open-registration spam protection (App Check / rate limits), 2FA, custom emails for usernames (needs an external email service), archiving old invoices for scale (the single JSON grows with invoices and photos), Vodafone Cash deep link, Fresha-inspired features.
6. Always re-verify claims on real data before telling Fady something is fixed: he has twice seen "fixed" things regress.
