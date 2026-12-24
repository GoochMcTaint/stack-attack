// Updates the Steam Deck / Linux AppImage from this project's GitHub releases.
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { pipeline } = require('node:stream/promises');

const LATEST = 'https://api.github.com/repos/GoochMcTaint/stack-attack/releases/latest';
const FILE = 'Stack-Attack.AppImage'; // its name in every release, see .github/workflows/build.yml

const newer = (a, b) => { const [x, y] = [a, b].map((v) => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

async function get(url, accept, fetch = globalThis.fetch) {
  let r;
  try { r = await fetch(url, { headers: { accept, 'user-agent': 'stack-attack' } }); } catch { throw new Error('Could not reach GitHub. Check your internet connection.'); }
  if (!r.ok) throw new Error('GitHub is not answering right now. Try again later.');
  return r;
}

// Returns null when this is the newest version, or what download() needs.
async function check(current, fetch) {
  const r = await (await get(LATEST, 'application/vnd.github+json', fetch)).json();
  const version = String(r.tag_name).replace(/^v/, ''), a = r.assets?.find((k) => k.name === FILE);
  if (!/^\d+\.\d+\.\d+$/.test(version) || !newer(version, current)) return null;
  if (!a?.digest?.startsWith('sha256:')) throw new Error('The new version is still being prepared. Try again in a few minutes.');
  return { version, url: a.url, size: a.size, sha256: a.digest.slice(7) };
}

// Puts the new version in place of target. Nothing is replaced until the whole file has arrived and checks out.
async function download(update, target, progress = () => {}, fetch) {
  const part = `${target}.part`, hash = createHash('sha256');
  let got = 0;
  try {
    const r = await get(update.url, 'application/octet-stream', fetch);
    await pipeline(r.body, async function* (chunks) { for await (const c of chunks) { hash.update(c); got += c.length; progress(got / update.size); yield c; } }, fs.createWriteStream(part, { mode: 0o755 }));
    if (hash.digest('hex') !== update.sha256) throw new Error('The download was damaged. Try again.');
    fs.renameSync(part, target);
  } catch (e) {
    fs.rmSync(part, { force: true });
    throw e.code === 'ENOSPC' ? new Error('There is not enough free space for the update.') : e;
  }
}
module.exports = { check, download, newer };
