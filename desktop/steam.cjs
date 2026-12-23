// The player's Steam display name, when Steam started the game (as a non-Steam game too).
// Read from Steam's own list of accounts on this computer. The login name is only used to find the right
// entry and never leaves this file. A game released on Steam should ask the Steamworks API instead.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

function personaFrom(text, login) {
  const users = [];
  for (const [, body] of text.matchAll(/"\d{15,}"\s*\{([^}]*)\}/g)) {
    const get = (k) => body.match(new RegExp(`"${k}"\\s+"((?:\\\\.|[^"\\\\])*)"`, 'i'))?.[1].replace(/\\(.)/g, '$1');
    users.push({ login: get('AccountName'), name: get('PersonaName'), recent: get('MostRecent') === '1', at: +get('Timestamp') || 0 });
  }
  const pick = (login && users.find((u) => u.login?.toLowerCase() === login.toLowerCase())) || users.find((u) => u.recent) || users.sort((a, b) => b.at - a.at)[0];
  return (pick?.name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
}

function steamName(env = process.env, home = os.homedir()) {
  if (!['SteamGameId', 'SteamAppId', 'SteamClientLaunch', 'SteamDeck'].some((k) => env[k] && env[k] !== '0')) return '';
  const roots = process.platform === 'win32'
    ? [env.SteamPath, path.join(env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Steam')]
    : [path.join(home, '.local/share/Steam'), path.join(home, '.steam/steam'), path.join(home, '.var/app/com.valvesoftware.Steam/.local/share/Steam')];
  for (const r of roots.filter(Boolean)) {
    try { const n = personaFrom(fs.readFileSync(path.join(r, 'config', 'loginusers.vdf'), 'utf8'), env.SteamAppUser || env.SteamUser); if (n) return n; } catch { /* not installed there */ }
  }
  return '';
}
module.exports = { steamName, personaFrom };
