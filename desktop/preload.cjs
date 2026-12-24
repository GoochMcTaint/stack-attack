const { contextBridge, ipcRenderer } = require('electron');
const arg = process.argv.find((a) => a.startsWith('--player-name='));
const update = process.argv.includes('--can-update') ? {
  check: () => ipcRenderer.invoke('update-check'), get: () => ipcRenderer.invoke('update-get'), restart: () => ipcRenderer.send('update-restart'),
  onProgress: (fn) => ipcRenderer.on('update-progress', (_e, percent) => fn(percent)),
} : null;
contextBridge.exposeInMainWorld('desktop', { update, host: () => ipcRenderer.invoke('host'), exit: () => ipcRenderer.send('exit'), saved: () => ipcRenderer.send('saved'), steamName: arg ? decodeURIComponent(arg.slice(14)) : '' });
