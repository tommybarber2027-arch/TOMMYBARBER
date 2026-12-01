const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('tbNative', {
  dir: () => ipcRenderer.invoke('tb:dir'),
  pick: () => ipcRenderer.invoke('tb:pick'),
  write: (p, t) => ipcRenderer.invoke('tb:write', p, t),
  list: p => ipcRenderer.invoke('tb:list', p),
  remove: p => ipcRenderer.invoke('tb:remove', p),
  version: () => ipcRenderer.invoke('tb:version'),
  autoUpdate: true
});
