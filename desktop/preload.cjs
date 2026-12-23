const { contextBridge, ipcRenderer } = require('electron');
const arg = process.argv.find((a) => a.startsWith('--player-name='));
contextBridge.exposeInMainWorld('desktop', { host: () => ipcRenderer.invoke('host'), exit: () => ipcRenderer.send('exit'), steamName: arg ? decodeURIComponent(arg.slice(14)) : '' });
