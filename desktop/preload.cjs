const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { host: () => ipcRenderer.invoke('host'), exit: () => ipcRenderer.send('exit') });
