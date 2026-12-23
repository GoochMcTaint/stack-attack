import test from 'node:test';
import assert from 'node:assert/strict';
import { pixelsFor, ANCHORS } from '../src/client/characters.js';
import { SIZE, HEAD, rect } from '../src/client/pixels.js';
import { PLAYABLE, BOSS } from '../src/shared/roster.js';

test('sprites: every mood of every character is drawn, distinct and in a small palette', () => {
  for (const c of [...PLAYABLE, BOSS]) {
    const seen = new Set();
    for (const m of ['normal', 'happy', 'worried', 'sad', 'blink']) {
      const { p } = pixelsFor(c.id, m); assert.equal(p.length, SIZE * (SIZE + HEAD)); assert.ok(p.slice(0, SIZE * (HEAD - 2)).every((v) => !v), 'bare heads stay out of the headroom');
      assert.ok(p.filter(Boolean).length > 500); assert.ok(new Set(p).size <= 24, `${c.id} ${new Set(p).size} colors`);
      seen.add(p.join());
    }
    assert.ok(seen.size >= (c === BOSS ? 4 : 5), c.id);
  }
});

test('cosmetics can be layered on every playable character, and the boss wears none', () => {
  const band = { paint: (p, a) => p.part(rect(Math.round(a.head.x - a.head.w / 2), a.head.y, a.head.w, 2), ['#ff00ff']) };
  for (const c of PLAYABLE) {
    const a = ANCHORS[c.id]; assert.ok(a.head && a.eyes.length && a.neck);
    assert.ok(pixelsFor(c.id, 'normal', [band]).p.includes('#ff00ff'));
    for (const [x, y] of a.eyes) assert.ok(pixelsFor(c.id).get(x, y), `${c.id} eye anchor sits on the face`);
  }
  assert.ok(!pixelsFor(BOSS.id, 'normal', [band]).p.includes('#ff00ff'));
});
