// Desktop window for Windows and Linux.
const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { steamName } = require('./steam.cjs');
const update = require('./update.cjs');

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
// Chromium keeps saves in memory for a minute or more. Steam closes games without warning, so write them out at once.
ipcMain.on('saved', (e) => e.sender.session.flushStorageData());

// Updating, for the AppImage only. Every answer is { error } or what the Options page asked for.
const self = process.env.APPIMAGE;
let found = null, busy = false;
const answer = (fn) => async (e) => { if (!self || busy) return { error: 'An update is already on its way.' }; busy = true; try { return await fn(e); } catch (x) { return { error: x.message }; } finally { busy = false; } };
ipcMain.handle('update-check', answer(async () => { found = await update.check(app.getVersion()); return found ? { version: found.version, size: found.size } : {}; }));
ipcMain.handle('update-get', answer(async (e) => {
  let shown = -1;
  await update.download(found, self, (f) => { const p = Math.floor(f * 100); if (p !== shown) e.sender.send('update-progress', shown = p); });
  return {};
}));
// Start the new file once this one has closed, so the two never share the saved games.
ipcMain.on('update-restart', () => {
  spawn('/bin/sh', ['-c', 'while kill -0 "$0" 2>/dev/null; do sleep 0.2; done; exec "$@"', String(process.pid), self, ...process.argv.slice(1)], { detached: true, stdio: 'ignore' }).unref();
  app.quit();
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // Steam sets SteamDeck=1 on a Deck, and its Gaming Mode runs everything inside gamescope.
  const full = process.argv.includes('--fullscreen') || process.env.SteamDeck === '1' || process.env.XDG_CURRENT_DESKTOP === 'gamescope';
  const win = new BrowserWindow({
    width: 1280, height: 900, minWidth: 480, minHeight: 560, backgroundColor: '#0b5f78', title: 'Stack Attack', fullscreen: full, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.cjs'), additionalArguments: [...(self ? ['--can-update'] : []), `--player-name=${encodeURIComponent(steamName())}`] },
  });
  const page = process.argv.includes('--debug') ? 'stack-attack-debug.html' : 'stack-attack.html';
  const remote = process.env.STACK_ATTACK_SERVER;
  win.loadFile(path.join(__dirname, '..', 'dist', page), remote ? { query: { server: remote } } : {});
  win.webContents.on('before-input-event', (_e, k) => {
    if (k.type === 'keyDown' && k.key === 'F11') win.setFullScreen(!win.isFullScreen());
  });
});
app.on('window-all-closed', () => app.quit());
