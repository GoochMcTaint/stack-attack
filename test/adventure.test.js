import test from 'node:test';
import assert from 'node:assert/strict';
import { newRun, cleanRun, roundBattle, roundDone, takePerk, retry, reroll, second, canSecond, goals, starsFor, retryCost, START_STARS, ROUNDS, BOSS_FROM } from '../src/shared/adventure.js';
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
  for (const l of LINES) { let was = '{}'; l.tiers.forEach((t, i) => { const mods = apply({ [l.id]: i + 1 }, 2), now = JSON.stringify(mods); assert.notEqual(now, was, `${l.id} ${i + 1}`); was = now; for (const k of Object.keys(mods)) assert.ok(k in MODS, k); }); }
  assert.deepEqual(cleanPerks({ bomb: 9, chain: 0, luck: 1.5, nope: 1, wind: 1, bond: 1 }), { bomb: 3, bond: 1 });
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

test('a run: score earns stars, and it survives saving at any point', () => {
  const r = newRun('zuzu', 'hard', 9), again = () => assert.deepEqual(cleanRun(JSON.parse(JSON.stringify(r))), r);
  again(); const [two, three] = goals(r); assert.deepEqual([0, two - 1, two, three].map((s) => starsFor(r, s)), [1, 1, 2, 3]);
  let skill = -9, last = 0;
  for (let i = 1; i < ROUNDS; i++) {
    const b = roundBattle(r), had = r.stars; assert.ok(b.skill > skill); skill = b.skill; assert.ok(goals(r)[0] > last); last = goals(r)[0];
    assert.equal(roundDone(r, true, goals(r)[0]), 'perk'); assert.equal(r.stars, had + 2); again(); assert.ok(!takePerk(r, 'nope')); const id = r.offer[0], was = r.perks[id] || 0; assert.ok(takePerk(r, id, 3)); assert.equal(r.perks[id], was + 1); if (id === 'bond' && !was) assert.equal(r.bond, 3); assert.ok(!takePerk(r, id), 'one per win'); again();
  }
  assert.equal(roundDone(r, true, 0), 'won'); assert.equal(r.earned, ROUNDS * 2 - 1); assert.equal(cleanRun(r), null);
  for (const bad of [null, {}, { ...newRun('pip', 'easy', 1), hero: 'x' }]) assert.equal(cleanRun(bad), null);
});

test('stars buy new choices, a second perk and another try, and nothing is free', () => {
  const r = newRun('pip', 'easy', 4), again = () => assert.deepEqual(cleanRun(JSON.parse(JSON.stringify(r))), r);
  assert.ok(!retry(r)); assert.equal(roundDone(r, false, 1e6), 'retry'); assert.equal(r.score, 0); again(); assert.ok(retry(r)); assert.equal(r.stars, 0); assert.ok(!r.down); assert.equal(retryCost(r), 3);
  assert.equal(roundDone({ ...r }, false, 0), 'over');
  roundDone(r, true, 0); r.stars = 4; const first = [...r.offer]; assert.ok(reroll(r)); assert.ok(r.offer.every((id) => !first.includes(id))); again();
  assert.ok(second(r)); assert.equal(r.stars, 0); assert.ok(!second(r)); assert.ok(!reroll(r)); again();
  assert.ok(takePerk(r, r.offer[0])); assert.equal(r.offer.length, 2); assert.ok(!canSecond(r)); r.stars = 9; assert.ok(!second(r), 'two at most'); again(); assert.ok(takePerk(r, r.offer[0])); assert.equal(r.offer, null); again();
});

test('saves from the 12-round version with lives carry over', () => {
  const { stars, earned, tries, down, bond, picks, rolls, ...old } = newRun('pip', 'easy', 1); old.lives = 2; old.round = 10; old.rivals = [...old.rivals, 'jinx', 'snaps', 'tango', 'boomer']; old.perks = { chain: 3, wind: 2, hex: 1, bomb: 1 }; old.offer = ['breath', 'bomb', 'slow'];
  const r = cleanRun(old); assert.equal(r.rivals.length, ROUNDS); assert.equal(r.round, ROUNDS - 1); assert.equal(r.stars, START_STARS + 2); assert.deepEqual(r.perks, { bomb: 1, chain: 2 }); assert.equal(r.offer.length, 3); assert.ok(r.offer.every((id) => LINES.some((l) => l.id === id)));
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
  { const sent = (own, set, bond) => { const [, b] = board(apply(own, bond)); b.chain = 1; b.points = 3; for (const r of b.grid) r.fill(null); Object.assign(b, set); const a = b.finishChain(); return a ? a.w * a.h : 0; };
    assert.equal(sent({}, {}), 3); assert.equal(sent({ heavy: 3 }, {}), 7); assert.equal(sent({ glass: 1 }, {}), 6); assert.equal(sent({ stand: 1 }, {}), 3); assert.equal(sent({ stand: 1 }, { danger: true }), 7);
    assert.equal(sent({ patience: 1 }, { waited: 1200 }), 3); assert.equal(sent({ patience: 1 }, { waited: 1200, chain: 2 }), 7); assert.equal(sent({ patience: 1 }, { waited: 1e6, chain: 2 }), 12); assert.equal(sent({}, { points: 0, extra: 3 }), 3); }
  { const [, b] = board(apply({ bond: 1 }, 1)); let n = 0; for (let i = 0; i < 9; i++) { for (const r of b.grid) r.fill(null); for (let x = 0; x < 3; x++) b.grid[0][x] = b.block(i % 9 < 6 ? 1 : 2); b.matches(); if (b.extra) { n++; b.extra = 0; } } assert.equal(n, 2, 'every third match with the color'); }
  { const [, b] = board(apply({ eater: 2 })); b.held = 3; b.eaten = 9; b.feed(); assert.equal(b.held, 3); b.held = null; b.feed(); assert.notEqual(b.held, null); assert.equal(b.eaten, 0); }
  { const rows = (own) => { const [m, b] = board(apply(own)); for (let i = 0; i < 900; i++) m.step(0, 0); return b.rowsRisen * 1e6 + b.riseAcc; }; assert.ok(rows({ slow: 3 }) < rows({ slow: 1 })); assert.ok(rows({ slow: 1 }) < rows({})); }
  { let kept = 0; for (let s = 1; s <= 80; s++) { const [m, b] = board(apply({ encore: 2 }), s); b.held = 0; m.step(BTN.POWER, 0); if (b.held !== null) kept++; } assert.ok(kept > 6 && kept < 28, `${kept} of 80`); }
});
