// Desktop window for Windows and Linux.
const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const os = require('node:os');
const path = require('node:path');
const { steamName } = require('./steam.cjs');

let server = null;
// "Host on this computer": runs the match server inside the game.
ipcMain.handle('host', async () => {
  const port = +(process.env.PORT || 8080);
  try {
    const { startServer } = await import('../server/server.js');
    server ||= await startServer({ port, ratingsFile: path.join(app.getPath('userData'), 'ratings.json') });
  } catch (e) {
    return { error: e.code === 'EADDRINUSE' ? `Port ${port} is already in use on this computer.` : 'The match server could not start.' };
  }
  const addresses = Object.values(os.networkInterfaces()).flat().filter((n) => n.family === 'IPv4' && !n.internal).map((n) => (port === 8080 ? n.address : `${n.address}:${port}`));
  return { port: server.port, addresses };
});
ipcMain.on('exit', () => app.quit());

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // Steam sets SteamDeck=1 on a Deck, and its Gaming Mode runs everything inside gamescope.
  const full = process.argv.includes('--fullscreen') || process.env.SteamDeck === '1' || process.env.XDG_CURRENT_DESKTOP === 'gamescope';
  const win = new BrowserWindow({
    width: 1280, height: 900, minWidth: 480, minHeight: 560, backgroundColor: '#0b5f78', title: 'Stack Attack', fullscreen: full, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs'), additionalArguments: [`--player-name=${encodeURIComponent(steamName())}`] },
  });
  const page = process.argv.includes('--debug') ? 'stack-attack-debug.html' : 'stack-attack.html';
  const remote = process.env.STACK_ATTACK_SERVER;
  win.loadFile(path.join(__dirname, '..', 'dist', page), remote ? { query: { server: remote } } : {});
  win.webContents.on('before-input-event', (_e, k) => {
    if (k.type === 'keyDown' && k.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
});
app.on('window-all-closed', () => app.quit());
