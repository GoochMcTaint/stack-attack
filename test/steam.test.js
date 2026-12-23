import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const { steamName, personaFrom } = createRequire(import.meta.url)('../desktop/steam.cjs');

const user = (id, login, name, recent, at) => `\t"${id}"\n\t{\n\t\t"AccountName"\t\t"${login}"\n\t\t"PersonaName"\t\t"${name}"\n\t\t"MostRecent"\t\t"${recent}"\n\t\t"Timestamp"\t\t"${at}"\n\t}\n`;
const file = `"users"\n{\n${user('76561190000000001', 'old_login', 'Old One', 0, 5)}${user('76561190000000002', 'my_login', 'Jungle \\"King\\" 9', 1, 9)}}\n`;

test('steam: shows the display name of the right account, never the login name', () => {
  assert.equal(personaFrom(file), 'Jungle "King" 9'); assert.equal(personaFrom(file, 'OLD_login'), 'Old One');
  assert.equal(personaFrom(file.replace('"1"', '"0"')), 'Jungle "King" 9', 'newest when none is marked'); assert.equal(personaFrom('nonsense'), '');
});

test('steam: only when Steam started the game', { skip: process.platform === 'win32' }, () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'steam-')), dir = path.join(home, '.local/share/Steam/config'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'loginusers.vdf'), file);
  assert.equal(steamName({ SteamGameId: '123' }, home), 'Jungle "King" 9'); assert.equal(steamName({}, home), ''); assert.equal(steamName({ SteamDeck: '1' }, '/nowhere'), '');
});
