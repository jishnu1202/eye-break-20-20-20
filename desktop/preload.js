const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('eye', {
  act: (a, cfg) => ipcRenderer.send('act', { a, cfg }),
  get: () => ipcRenderer.invoke('get'),
  onState: (cb) => ipcRenderer.on('state', (_e, s) => cb(s))
});
