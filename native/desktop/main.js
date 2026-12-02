const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path'), fs = require('fs');
// ثابت: الاسم ده بيحدد مكان حفظ بيانات البرنامج محليًا (userData). لازم يفضل زي ما هو حتى لو غيّرنا اسم البرنامج الظاهر (productName)،
// عشان أجهزة الكمبيوتر اللي فيها البرنامج متسطّب بالاسم القديم ما تحسش إن بياناتها اتمسحت بعد التحديث.
app.setName('Fingo Salon');
const URL_APP = (process.env.TB_URL || 'https://salon.fingosoft.com/');
const cfgFile = () => path.join(app.getPath('userData'), 'backup-config.json');
const readCfg = () => { try { return JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); } catch (e) { return {}; } };
const baseDir = () => { const c = readCfg(); const d = c.dir || path.join(app.getPath('documents'), 'SalonBackup'); fs.mkdirSync(d, { recursive: true }); return d; };
const safe = rel => { const b = path.resolve(baseDir()), p = path.resolve(b, String(rel || '')); if (p !== b && !p.startsWith(b + path.sep)) throw new Error('bad path'); return p; };

ipcMain.handle('tb:dir', () => baseDir());
ipcMain.handle('tb:pick', async () => { const r = await dialog.showOpenDialog({ title: 'اختار فولدر النسخ الاحتياطي', properties: ['openDirectory', 'createDirectory'] }); if (r.canceled || !r.filePaths[0]) return null; fs.writeFileSync(cfgFile(), JSON.stringify({ dir: r.filePaths[0] })); return r.filePaths[0]; });
ipcMain.handle('tb:write', (e, rel, text) => { const p = safe(rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p + '.tmp', String(text), 'utf8'); fs.renameSync(p + '.tmp', p); return true; });
ipcMain.handle('tb:list', (e, rel) => { try { return fs.readdirSync(safe(rel)); } catch (x) { return []; } });
ipcMain.handle('tb:remove', (e, rel) => { try { fs.unlinkSync(safe(rel)); } catch (x) { } return true; });

function create() {
  const win = new BrowserWindow({ width: 1366, height: 820, backgroundColor: '#0B0A08', autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'), title: 'Skyden',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false } });
  win.maximize();
  win.loadURL(URL_APP);
  win.webContents.on('did-fail-load', (e, code, d, u, main) => { if (main) win.loadFile(path.join(__dirname, 'offline.html')); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith(URL_APP)) { shell.openExternal(url); return { action: 'deny' }; } return { action: 'allow' }; });
}
ipcMain.handle('tb:version', () => app.getVersion());

// ===== تحديث البرنامج نفسه: أول ما يفتح (وكل 6 ساعات) بيشوف لو فيه نسخة أحدث على الموقع، ينزّلها في الخلفية ويسأل قبل ما يسطّبها فوق القديمة =====
// النسخ بتتنشر في https://salon.fingosoft.com/downloads/ (latest.yml + Skyden-Setup.exe) من GitHub Actions. مفيش مسح للبرنامج ولا للبيانات
function setupUpdates() {
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch (e) { return; }
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true; autoUpdater.autoInstallOnAppQuit = true;
  let asked = false;
  autoUpdater.on('update-downloaded', async info => {
    if (asked) return; asked = true;
    const w = BrowserWindow.getAllWindows()[0];
    const r = await dialog.showMessageBox(w, { type: 'info', buttons: ['حدّث دلوقتي', 'بعدين'], defaultId: 0, cancelId: 1, title: 'تحديث Skyden',
      message: 'فيه نسخة جديدة من برنامج Skyden (' + (info && info.version || '') + ')', detail: 'البرنامج هيقفل ويتحدّث ويفتح تاني لوحده في ثواني. بياناتك محفوظة ومش هتتمسح.\nلو اخترت "بعدين" هيتحدّث لوحده لما تقفل البرنامج.' });
    if (r.response === 0) { setImmediate(() => autoUpdater.quitAndInstall(true, true)); } else asked = false;
  });
  autoUpdater.on('error', () => { });
  const check = () => { try { autoUpdater.checkForUpdates().catch(() => { }); } catch (e) { } };
  setTimeout(check, 8000); setInterval(check, 6 * 3600000);
}

const lock = app.requestSingleInstanceLock();
if (!lock) app.quit(); else { app.whenReady().then(() => { create(); setupUpdates(); }); app.on('window-all-closed', () => app.quit()); }
