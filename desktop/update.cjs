// Updates the Steam Deck / Linux AppImage from this project's GitHub releases.
// The repository is private, so GitHub wants a key: a read-only token that install-deck.sh saves on the device.
// Without one the same requests work as soon as the repository is public.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createHash } = require('node:crypto');

const LATEST = 'https://api.github.com/repos/GoochMcTaint/stack-attack/releases/latest';
const FILE = 'Stack-Attack.AppImage'; // its name in every release, see .github/workflows/build.yml
const KEY = path.join(os.homedir(), '.config', 'stack-attack-update', 'key');

const readKey = () => { try { return fs.readFileSync(KEY, 'utf8').trim(); } catch { return ''; } };
const newer = (a, b) => { const [x, y] = [a, b].map((v) => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

async function get(url, accept, { fetch = globalThis.fetch, key = readKey() } = {}) {
  let r;
  try { r = await fetch(url, { headers: { accept, 'user-agent': 'stack-attack', ...(key && { authorization: `Bearer ${key}` }) } }); } catch { throw new Error('Could not reach GitHub. Check your internet connection.'); }
  if ([401, 403, 404].includes(r.status)) throw new Error('GitHub did not accept the update key. It may have expired. Run the install command again with a new one.');
  if (!r.ok) throw new Error('GitHub is not answering right now. Try again later.');
  return r;
}

// Returns null when this is the newest version, or what download() needs.
async function check(current, how) {
  const r = await (await get(LATEST, 'application/vnd.github+json', how)).json();
  const version = String(r.tag_name).replace(/^v/, ''), a = r.assets?.find((k) => k.name === FILE);
  if (!/^\d+\.\d+\.\d+$/.test(version) || !newer(version, current)) return null;
  if (!a?.digest?.startsWith('sha256:')) throw new Error('The new version is still being prepared. Try again in a few minutes.');
  return { version, url: a.url, size: a.size, sha256: a.digest.slice(7) };
}

// Puts the new version in place of target. Nothing is replaced until the whole file has arrived and checks out.
async function download(update, target, progress = () => {}, how) {
  const part = `${target}.part`, hash = createHash('sha256'), out = fs.createWriteStream(part, { mode: 0o755 });
  let got = 0;
  try {
    const r = await get(update.url, 'application/octet-stream', how);
    for await (const chunk of r.body) { hash.update(chunk); got += chunk.length; if (!out.write(chunk)) await new Promise((ok, no) => { out.once('drain', ok); out.once('error', no); }); progress(got / update.size); }
    await new Promise((ok, no) => { out.once('error', no); out.end(ok); });
    if (hash.digest('hex') !== update.sha256) throw new Error('The download was damaged. Try again.');
    fs.renameSync(part, target);
  } catch (e) {
    out.destroy(); fs.rmSync(part, { force: true });
    throw e.code === 'ENOSPC' ? new Error('There is not enough free space for the update.') : e;
  }
}
module.exports = { check, download, newer };
