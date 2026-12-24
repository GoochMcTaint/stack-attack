import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, BATTLE_SONGS, Audio } from '../src/client/audio.js';

test('every song is whole: full bars, a chord for each, sensible notes', () => {
  assert.ok(BATTLE_SONGS.length >= 4); for (const n of BATTLE_SONGS) assert.ok(SONGS[n], n);
  for (const [name, s] of Object.entries(SONGS)) {
    assert.equal(s.lead.length, s.chords.length, name); assert.equal(s.bass.length, 8); assert.equal(s.drums.length, 16);
    s.lead.forEach((b, i) => { assert.equal(b.length, 8, `${name} bar ${i + 1}`); for (const n of b) assert.ok(n === null || (n >= 60 && n <= 96), `${name} ${n}`); }); for (const c of s.chords) assert.equal(c.length, 3);
  }
});

test('the music speeds up as the stack climbs and settles again', () => {
  const node = () => new Proxy(() => node(), { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'getChannelData' ? () => new Float32Array(9) : node()), set: () => true });
  const ctx = new Proxy({ currentTime: 0, state: 'running', sampleRate: 9 }, { get: (t, k) => (k in t ? t[k] : node()), set: (t, k, v) => { t[k] = v; return true; } });
  const a = new Audio(ctx); a.setSong('river', 0);
  const notes = (aim) => { a.aim = aim; for (let i = 0; i < 600; i++) { ctx.currentTime += 1 / 60; a.update(); } const from = a.pos; for (let i = 0; i < 600; i++) { ctx.currentTime += 1 / 60; a.update(); } return a.pos - from; };
  const calm = notes(0), high = notes(1); assert.ok(high / calm > 1.35 && high / calm < 1.5, `${calm} then ${high}`); assert.ok(Math.abs(notes(0) - calm) <= 2);
});
