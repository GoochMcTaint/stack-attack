import test from 'node:test';
import assert from 'node:assert/strict';
import { Lesson, STEPS, PARTS } from '../src/shared/lessons.js';
import { BTN, POWERS, ABILITY_COST } from '../src/core/config.js';

// Does what each step asks, one tap every few ticks, like a careful player.
function hand(L, t) {
  if (t % 6) return 0;
  const s = L.step, c = L.me.cursor, g = s.target;
  if (s.type !== 'do') return 0;
  if (!g) return s.allow & (BTN.POWER | BTN.RAISE | BTN.SPECIAL) ? s.allow & (BTN.POWER | BTN.RAISE | BTN.SPECIAL) : BTN.LEFT;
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

test('tutorial: nothing the player raises or shoves is taken back afterwards', () => {
  const L = new Lesson(); let t = 0, up = 0; const look = (b) => b.grid.map((r) => r.map((k) => k?.c ?? (k ? 'g' : '.')).join('')).join('/');
  while (!L.over) {
    const mine = look(L.me), theirs = look(L.rival), at = L.index;
    if (L.paused) L.next();
    else { L.tick(hand(L, t++)); up += L.me.events.filter((e) => e.type === 'raise').length; if (L.index !== at) continue; }
    if (L.over) break;
    assert.equal(look(L.rival) === theirs || L.index === at, true, `the coach's board changed at step ${L.index}`);
    if (STEPS[at].part === 'Raising' && L.index !== at) assert.equal(look(L.me), mine);
  }
  assert.equal(up, 3); assert.ok(L.rival.grid.filter((r) => r.some(Boolean)).length > 6, 'the stone and the shove are still there');
  assert.ok(!STEPS[STEPS.findIndex((s) => s.part === 'Raising') + 1].board, 'the next lesson carries on with the same tiles');
});

test('tutorial: holding raise brings up three rows and no more, and the coach attacks with Colorblind', () => {
  const L = new Lesson(), hits = new Set(); let t = 0, up = 0;
  while (!L.over) { if (L.paused) { L.next(); continue; } L.tick(L.step.rows ? BTN.RAISE : hand(L, t++)); for (const e of L.me.events) { if (e.type === 'raise') up++; if (e.type === 'hit') hits.add(POWERS[e.kind]); } }
  assert.equal(up, 3); assert.deepEqual([...hits], ['colorblind']);
});

test('tutorial: every character learns to use their own special', () => {
  for (const name of Object.keys(ABILITY_COST)) {
    const L = new Lesson(name); let t = 0, used = null;
    while (!L.over) { if (L.paused) { L.next(); continue; } L.tick(hand(L, t++)); assert.ok(t < 20000, name); const e = L.me.events.find((k) => k.type === 'ability'); if (e) { used = e.name; assert.ok(L.step.allow & BTN.SPECIAL); } }
    assert.equal(used, name);
  }
});

test('tutorial: holding swap in the wrong place is refused once, not on every tick', () => {
  const L = new Lesson(); while (L.step.part !== 'Swapping') { if (L.paused) L.next(); else L.tick(hand(L, L.match.tick)); }
  L.tick(0); L.tick(BTN.LEFT); L.tick(0); let n = 0; for (let i = 0; i < 120; i++) { L.tick(BTN.SWAP); n += L.nudge; } assert.equal(n, 1);
  L.tick(0); L.tick(BTN.SWAP); assert.ok(L.nudge);
});
