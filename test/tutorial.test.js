import test from 'node:test';
import assert from 'node:assert/strict';
import { Lesson, STEPS, PARTS } from '../src/shared/lessons.js';
import { BTN } from '../src/core/config.js';

// Does what each step asks, one tap every few ticks, like a careful player.
function hand(L, t) {
  if (t % 6) return 0;
  const s = L.step, c = L.me.cursor, g = s.target;
  if (s.type !== 'do') return 0;
  if (!g) return s.allow & (BTN.POWER | BTN.RAISE) ? s.allow & (BTN.POWER | BTN.RAISE) : BTN.LEFT;
  if (c.vertical !== !!g.v) return BTN.ROTATE;
  if (c.x !== g.x) return c.x < g.x ? BTN.RIGHT : BTN.LEFT;
  if (c.y !== g.y) return c.y < g.y ? BTN.UP : BTN.DOWN;
  return BTN.SWAP;
}

test('tutorial: can be finished by following the instructions, and never stalls', () => {
  const L = new Lesson(), seen = new Set(); let t = 0;
  while (!L.over) {
    seen.add(L.index);
    if (L.paused) { const tick = L.match.tick; L.tick(255); assert.equal(L.match.tick, tick, 'time stands still while the coach talks'); L.next(); continue; }
    const at = L.index; let n = 0;
    while (L.index === at) { L.tick(hand(L, t++)); assert.ok(++n < 900, `step ${at} stalled: ${STEPS[at].say || 'watch'}`); assert.equal(L.match.winner, null); }
  }
  assert.equal(seen.size, STEPS.length); assert.equal(L.part, PARTS.length);
});

test('tutorial: mashing every button cannot break it', () => {
  const L = new Lesson(); let r = 7, t = 0;
  while (!L.over) {
    if (L.paused) { L.next(); continue; }
    const at = L.index; let n = 0;
    while (L.index === at) {
      r = (r * 16807) % 2147483647;
      L.tick(n < 300 ? r & 255 : hand(L, t++)); // mash, then follow the instructions
      assert.ok(++n < 1500, `step ${at} stuck after mashing`); assert.equal(L.match.winner, null);
    }
  }
});

test('tutorial: teaches a real match, combo, chain, shove, stone, bomb and freeze', () => {
  const L = new Lesson(); let t = 0; const best = { size: 0, chain: 0 }, kinds = new Set();
  while (!L.over) { if (L.paused) { L.next(); continue; } L.tick(hand(L, t++)); for (const [i, b] of L.match.boards.entries()) for (const e of b.events) { kinds.add(i + e.type); if (!i && e.type === 'clear') { best.size = Math.max(best.size, e.size); best.chain = Math.max(best.chain, e.chain); } } }
  assert.ok(best.size >= 5 && best.chain >= 2);
  for (const k of ['0swap', '0clear', '0raise', '0break', '0bomb', '0collect', '0hit', '1shoved', '1hit', '1land']) assert.ok(kinds.has(k), k);
});
