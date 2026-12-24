import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, cleanRun, roundBattle, roundDone, takePerk, ROUNDS, LIVES, BOSS_FROM } from '../src/shared/adventure.js';
import { LINES, PERK_COUNT, apply, offer, cleanPerks } from '../src/shared/perks.js';
import { PLAYABLE, BOSS } from '../src/shared/roster.js';
import { Rng } from '../src/core/rng.js';
import { Match } from '../src/core/match.js';
import { Bot } from '../src/ai/bot.js';
import { BTN, MODS, COUNTDOWN_TICKS } from '../src/core/config.js';

const board = (mods, seed = 5) => { const m = new Match(seed, { level: 1, mods }); while (m.tick < COUNTDOWN_TICKS) m.step(0, 0); return [m, m.boards[0]]; };
const seen = (m, b, type, ticks, bits = 0) => { for (let i = 0; i < ticks; i++) { m.step(i ? 0 : bits, 0); if (b.events.some((e) => e.type === type)) return true; b.events = []; } return false; };

test('30 perks, and every one of them changes something', () => {
  assert.equal(PERK_COUNT, 30);
  for (const l of LINES) { let was = '{}'; l.tiers.forEach((t, i) => { const mods = apply({ [l.id]: i + 1 }), now = JSON.stringify(mods); assert.notEqual(now, was, `${l.id} ${i + 1}`); was = now; for (const k of Object.keys(mods)) assert.ok(k in MODS, k); }); }
  assert.deepEqual(cleanPerks({ bomb: 9, chain: 0, luck: 1.5, nope: 1, wind: 1 }), { bomb: 3, wind: 1 });
});

test('offers: three different perks, upgrades only for what you own, one tier at a time', () => {
  const rng = new Rng(3);
  for (let i = 0; i < 300; i++) {
    const own = {}; for (let k = 0; k < i % 28; k++) { const o = offer(own, rng), id = o[rng.int(o.length)]; own[id] = (own[id] || 0) + 1; }
    const o = offer(own, rng), open = LINES.filter((l) => (own[l.id] || 0) < l.tiers.length);
    assert.equal(o.length, Math.min(3, open.length)); assert.equal(new Set(o).size, o.length); assert.ok(o.every((id) => open.some((l) => l.id === id)));
    if (open.some((l) => own[l.id])) assert.ok(o.some((id) => own[id]), 'an upgrade is among them');
  }
  assert.deepEqual(offer(Object.fromEntries(LINES.map((l) => [l.id, l.tiers.length])), rng), []);
});

test('a run: 8 rivals, never yourself, no quick repeats, the idol only late', () => {
  const met = new Set();
  for (let s = 1; s < 200; s++) {
    const { rivals } = newRun('pip', 'medium', s); assert.equal(rivals.length, ROUNDS); assert.ok(!rivals.includes('pip'));
    rivals.forEach((id, i) => { met.add(id); if (i) assert.notEqual(id, rivals[i - 1]); if (id === BOSS.id) assert.ok(i + 1 >= BOSS_FROM); });
    assert.ok(rivals.filter((id) => id === BOSS.id).length <= 1);
  }
  assert.equal(met.size, PLAYABLE.length); // everyone but you, and the idol
});

test('a run: wins bring a choice, losses cost a life, and it survives saving at any point', () => {
  const r = newRun('zuzu', 'hard', 9), again = () => assert.deepEqual(cleanRun(JSON.parse(JSON.stringify(r))), r);
  again(); assert.equal(roundDone(r, false, 999), 'retry'); assert.equal(r.score, 0); assert.equal(r.round, 0); assert.equal(r.lives, LIVES - 1);
  let skill = -9;
  for (let i = 1; i < ROUNDS; i++) {
    const b = roundBattle(r); assert.ok(b.skill > skill); skill = b.skill;
    assert.equal(roundDone(r, true, 100), 'perk'); again(); assert.ok(!takePerk(r, 'nope')); const id = r.offer[0], was = r.perks[id] || 0; assert.ok(takePerk(r, id)); assert.equal(r.perks[id], was + 1); assert.ok(!takePerk(r, id), 'one per win'); again();
  }
  assert.equal(roundDone(r, true, 100), 'won'); assert.equal(r.score, ROUNDS * 100);
  const long = { ...newRun('pip', 'easy', 1), round: 10 }; long.rivals = [...long.rivals, 'jinx', 'snaps', 'tango', 'boomer']; assert.equal(cleanRun(long).rivals.length, ROUNDS); assert.equal(cleanRun(long).round, ROUNDS - 1, 'an old 12-round save goes on to the final round');
  const l = newRun('zuzu', 'easy', 1); assert.deepEqual([1, 2, 3].map(() => roundDone(l, false, 0)), ['retry', 'retry', 'over']);
  for (const bad of [null, {}, { ...r }, { ...newRun('pip', 'easy', 1), hero: 'x' }, { ...newRun('pip', 'easy', 1), lives: 9 }]) assert.equal(cleanRun(bad), null);
});

test('without perks a match is exactly what it always was, and perks only touch the player', () => {
  const play = (o) => { const m = new Match(44, { level: 1, ...o }), a = new Bot(0.5, 1), b = new Bot(0.5, 2); for (let i = 0; i < 3000 && m.winner === null; i++) m.step(a.update(m.boards[0]), b.update(m.boards[1])); return m.hash?.() ?? m.boards.map((x) => x.hash()); };
  assert.deepEqual(play({}), play({ mods: {} }));
  const [m] = board(apply({ slow: 3, ward: 3 })); assert.deepEqual(m.boards[1].mods, { ...MODS });
});

test('perk effects in play', () => {
  { const [, b] = board(apply({ ward: 2 })), had = b.incoming.length; b.receive(8, 1); b.receive(8, 1); assert.equal(b.incoming.length, had); b.receive(8, 1); assert.equal(b.incoming.length, had + 1); }
  { const [m, b] = board(apply({ luck: 2 })); assert.notEqual(b.held, null); b.held = 1; assert.ok(seen(m, b, 'bomb', 30, BTN.POWER)); assert.equal(b.stats.used, 1); }
  { const size = (own) => { const [m, b] = board(apply(own)); b.held = 1; m.step(BTN.POWER, 0); const e = b.events.find((k) => k.type === 'bomb'); return [e.w, e.h]; }; assert.deepEqual(size({}), [1, 1]); assert.deepEqual(size({ bomb: 1 }), [2, 1]); assert.deepEqual(size({ bomb: 3 }), [3, 2]); }
  { const [, b] = board(apply({ wind: 1 })); b.die(); assert.ok(!b.dead); b.die(); assert.ok(b.dead); }
  { const [, b] = board(apply({ hex: 2 })), [, c] = board({}); const time = (hex) => { const [m, x] = board({}); x.hitWith(0, hex); let n = 0; for (let i = 0; i < 900; i++) { m.step(0, 0); if (x.freeze) n++; } return n; }; assert.equal(b.mods.hex, 200); assert.equal(c.mods.hex, 100); assert.ok(Math.abs(time(200) / time(100) - 2) < 0.1); }
  { const rows = (own) => { const [m, b] = board(apply(own)); for (let i = 0; i < 900; i++) m.step(0, 0); return b.rowsRisen * 1e6 + b.riseAcc; }; assert.ok(rows({ slow: 3 }) < rows({ slow: 1 })); assert.ok(rows({ slow: 1 }) < rows({})); }
  { let kept = 0; for (let s = 1; s <= 80; s++) { const [m, b] = board(apply({ encore: 2 }), s); b.held = 0; m.step(BTN.POWER, 0); if (b.held !== null) kept++; } assert.ok(kept > 6 && kept < 28, `${kept} of 80`); }
});
