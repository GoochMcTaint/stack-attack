import { lettered } from '../src/client/nameplate.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, ACTIVE } from '../src/themes/index.js';
import { ART } from '../src/themes/art.js';

test('every theme is complete, so changing ACTIVE is all it takes to switch', () => {
  assert.ok(THEMES[ACTIVE]); assert.deepEqual(Object.keys(THEMES), Object.keys(ART));
  const ids = new Set();
  for (const [name, t] of Object.entries(THEMES)) {
    const art = ART[name]; assert.equal(t.PLAYABLE.length, 8, name);
    for (const c of [...t.PLAYABLE, t.BOSS]) {
      assert.ok(!ids.has(c.id), `${c.id} is used twice`); ids.add(c.id);
      for (const k of ['name', 'animal', 'shout']) assert.ok(c[k], `${c.id} needs ${k}`);
      assert.equal(typeof art.NAMES[c.id]?.fill, 'function', `${c.id} has no lettering`); assert.ok(lettered(c.name, c.animal), `${c.name} or ${c.animal} uses a letter nameplate.js does not have`);
      assert.equal(typeof art.DRAW[c.id], 'function', `${c.id} has no sprite`);
      assert.equal(typeof art.SCENES[c.theme.kind], 'function', `${c.id} has no scene`);
      assert.ok(art.LIMBS[c.id]?.feet, `${c.id} cannot stand on the path`);
      if (c !== t.BOSS) assert.ok(art.ANCHORS[c.id], `${c.id} has no cosmetic anchors`);
      { const e = art.ENDINGS[c.id]; assert.ok(e?.title && e.text && e.back && e.front && e.at, `${c.id} has no ending`); }
    }
    assert.equal(typeof art.FOREGROUND, 'function'); assert.equal(typeof art.TITLE.paint, 'function'); assert.ok(art.TITLE.sky.length > 1);
    assert.equal(typeof art.PATH.far, 'function'); assert.ok(art.PATH.layers.every((l) => l.speed > 0 && typeof l.paint === 'function')); assert.equal(art.WALL.length, 4);
    assert.equal(art.PALETTE.length, 4); assert.equal(art.FACES.length, 4); assert.equal(art.STONE.length, 4);
    for (const f of art.FACES) { assert.equal(f.face.length, 12); for (const r of [...f.face, ...Object.values(f.scared), ...Object.values(f.happy)]) { assert.equal(r.length, 14, r); for (const c of r) assert.ok(c === '.' || f.key[c], `no color for ${c}`); } }
  }
});
