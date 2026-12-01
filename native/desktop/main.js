const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path'), fs = require('fs');
const URL_APP = (process.env.TB_URL || 'https://tommybarber2027-arch.github.io/TOMMYBARBER/');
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
  const win = new BrowserWindow({ width: 1366, height: 820, backgroundColor: '#0B0A08', autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false } });
  win.maximize();
  win.loadURL(URL_APP);
  win.webContents.on('did-fail-load', (e, code, d, u, main) => { if (main) win.loadFile(path.join(__dirname, 'offline.html')); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (!url.startsWith(URL_APP)) { shell.openExternal(url); return { action: 'deny' }; } return { action: 'allow' }; });
}
const lock = app.requestSingleInstanceLock();
if (!lock) app.quit(); else { app.whenReady().then(create); app.on('window-all-closed', () => app.quit()); }
