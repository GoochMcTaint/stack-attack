import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/shared/items.js';
import { PICTURES, cleanPicture } from '../src/shared/pictures.js';
import { COLLECTIBLES, collected, cleanProgress, battleDone, storyDone, bossOpen, toward, describe, claim } from '../src/shared/unlocks.js';
import { rankOf, rankAfter, METALS, FREE_TOP, NO_BOSS_TOP } from '../src/shared/rank.js';
import { PLAYABLE, BOSS, who } from '../src/shared/roster.js';

const none = { bestChain: 0, bestCombo: 0, score: 0 };
const win = (p, rival, level, times = 1) => { for (let i = 0; i < times; i++) battleDone(p, { won: true, rival, level, stats: none }); };
const has = (p, id) => { claim(p); return p.got.includes(id); };

test('everything starts locked, with a goal that can be read and reached', () => {
  const p = cleanProgress(null); assert.deepEqual(claim(p), []);
  for (const k of COLLECTIBLES) {
    assert.ok(describe(k.unlock).length > 8 && !/undefined|NaN/.test(describe(k.unlock)), k.id);
    const [have, need] = toward(k.unlock, p); assert.equal(have, 0); assert.ok(need >= 1);
    for (const id of [k.unlock.rival, k.unlock.hero].filter(Boolean)) assert.equal(who(id)?.id, id);
  }
  assert.equal(new Set(COLLECTIBLES.filter((k) => !k.secret).map((k) => describe(k.unlock))).size, COLLECTIBLES.filter((k) => !k.secret).length, 'no two items share a goal');
  for (const c of PLAYABLE) { for (const l of ['easy', 'medium', 'hard']) { win(p, c.id, l, 2); win(p, BOSS.id, l); storyDone(p, { hero: c.id, level: l, flawless: true }); } }
  p.tutorial = true; battleDone(p, { won: false, rival: 'pip', level: 'easy', stats: { bestChain: 9, bestCombo: 9, score: 1e6, used: 80 } }); battleDone(p, { won: true, rival: 'pip', level: 'easy', seconds: 40, stats: { ...none, peril: true } });
  for (let i = 0; i < 200; i++) win(p, BOSS.id, 'hard');
  assert.equal(claim(p).length, COLLECTIBLES.length); assert.deepEqual(claim(p), [], 'each item is announced once');
});

test('difficulty means that one or harder, and losses never count as wins', () => {
  const p = cleanProgress(null);
  battleDone(p, { won: false, rival: 'snaps', level: 'hard', stats: none }); assert.ok(!has(p, 'shades'));
  win(p, 'snaps', 'easy'); assert.ok(has(p, 'shades')); assert.ok(!has(p, 'eyepatch')); win(p, 'snaps', 'hard'); assert.ok(has(p, 'eyepatch'));
  win(p, 'jinx', 'medium'); assert.ok(!has(p, 'tuxedo')); win(p, 'jinx', 'hard'); assert.ok(has(p, 'tuxedo')); assert.ok(!has(p, 'redcap')); win(p, 'pip', 'easy'); assert.ok(has(p, 'redcap'));
  storyDone(p, { hero: 'dozer', level: 'easy', flawless: false }); assert.ok(has(p, 'overalls')); for (const id of ['knighthelm', 'robothelm', 'santahat', 'robotsuit']) assert.ok(!has(p, id));
  storyDone(p, { hero: 'dozer', level: 'hard', flawless: true }); assert.ok(has(p, 'knighthelm') && has(p, 'robothelm')); assert.deepEqual(toward({ type: 'story', heroes: 3 }, p), [1, 3], 'the same character twice is one');
});

test('a damaged save loads as far as it makes sense', () => {
  for (const bad of [undefined, 5, 'x', [], { wins: 7, runs: 'no', got: {}, chain: NaN }]) assert.deepEqual(claim(cleanProgress(bad)), []);
  const p = cleanProgress(JSON.parse(JSON.stringify({ wins: { 'pip|easy': 2, 'pip|silly': 9, 'x|hard': -1 }, got: ['redcap', 'fake'], runs: ['pip|easy|yes', 'junk'] })));
  assert.deepEqual([p.wins, p.got, p.runs], [{ 'pip|easy': 2 }, ['redcap'], ['pip|easy|yes']]);
});

test('streaks, quick wins, comebacks and power-ups', () => {
  const p = cleanProgress(null), play = (won, seconds, stats) => battleDone(p, { won, rival: 'pip', level: 'easy', seconds, stats: { ...none, ...stats } });
  play(true, 300); play(true, 300); play(false, 20, { peril: true, used: 24 }); play(true, 60); assert.ok(!['bowtie', 'scarf', 'cape', 'backpack'].some((id) => has(p, id)));
  play(true, 59.2, { used: 1 }); assert.ok(!has(p, 'scarf'), 'rounded up to 60'); assert.ok(has(p, 'backpack')); play(true, 45, { peril: true }); for (const id of ['bowtie', 'scarf', 'cape']) assert.ok(has(p, id), id);
  assert.deepEqual(cleanProgress(JSON.parse(JSON.stringify(p))), p, 'survives saving');
});

test('rank: Wood 5 to Diamond 1, with Hard needed past Gold 3 and Mossgrin for the last step', () => {
  assert.equal(rankOf(0).name, 'Wood 5'); assert.equal(rankOf(499).name, 'Wood 1'); assert.equal(rankOf(500).name, 'Bronze 5'); assert.equal(rankOf(FREE_TOP).name, 'Gold 3'); assert.equal(rankOf(NO_BOSS_TOP).name, 'Diamond 2'); assert.equal(rankOf(1e9).name, 'Diamond 1');
  assert.deepEqual([...new Set(Array.from({ length: 30 }, (_, i) => rankOf(i * 100).name.split(' ')[0]))], METALS);
  const climb = (level, beaten, from = 0) => { let p = from; for (let i = 0; i < 400; i++) p = rankAfter(p, { won: true, level, stars: 3, chain: 9 }, beaten); return rankOf(p).name; };
  assert.equal(climb('easy', true), 'Gold 3'); assert.equal(climb('medium', true), 'Gold 3'); assert.equal(climb('hard', false), 'Diamond 2'); assert.equal(climb('hard', true), 'Diamond 1'); assert.equal(climb('medium', true, 2600), 'Diamond 4', 'an easier win never lowers a rank');
  const win = (o) => rankAfter(0, { won: true, level: 'medium', stars: 1, chain: 1, ...o }, true); for (const better of [{ stars: 3 }, { chain: 4 }, { level: 'hard' }, { boss: true }]) assert.ok(win(better) > win({}), JSON.stringify(better));
  assert.equal(rankAfter(503, { won: false }, false), 500, 'a loss never costs your metal'); assert.equal(rankAfter(560, { won: false }, false), 552); assert.equal(rankAfter(0, { won: false }, false), 0);
});

test('Mossgrin joins only after Story on Hard, and older progress earns a starting rank', () => {
  const p = cleanProgress(null); assert.equal(p.rank, 0); storyDone(p, { hero: 'pip', level: 'medium', flawless: true }); assert.ok(!bossOpen(p)); storyDone(p, { hero: 'pip', level: 'hard', flawless: false }); assert.ok(bossOpen(p));
  const old = cleanProgress({ wins: { 'pip|medium': 10, 'jinx|easy': 4 } }); assert.ok(old.rank > 200); assert.equal(cleanProgress(JSON.parse(JSON.stringify(old))).rank, old.rank); assert.equal(cleanProgress({ rank: 7, wins: { 'pip|hard': 50 } }).rank, 7);
});

test('profile pictures: eight are free, the rest are earned, and Mossgrin\u2019s stays a secret until then', () => {
  assert.equal(PICTURES.filter((p) => !p.unlock).length, PLAYABLE.length); assert.equal(new Set(PICTURES.map((p) => p.id)).size, PICTURES.length); assert.ok(PICTURES.every((p) => !ITEMS.some((k) => k.id === p.id)));
  const p = cleanProgress(null), all = collected(p)[1]; assert.equal(all, COLLECTIBLES.length - 1);
  win(p, 'pip', 'easy', 2); assert.ok(!has(p, 'pic-tile-frog')); win(p, 'pip', 'easy'); assert.ok(has(p, 'pic-tile-frog')); assert.equal(collected(p)[1], all);
  p.rank = 1499; assert.ok(!has(p, 'pic-silver')); p.rank = 1500; assert.ok(has(p, 'pic-silver')); assert.equal(rankOf(1500).name, 'Silver 5');
  storyDone(p, { hero: 'pip', level: 'hard', flawless: false }); assert.ok(has(p, 'pic-mossgrin')); assert.equal(collected(p)[1], all + 1);
  assert.equal(cleanPicture('pic-bomb'), 'pic-bomb'); assert.equal(cleanPicture({}), PICTURES[0].id); assert.equal(cleanPicture('<b>', 'pic-pip'), 'pic-pip');
});
