import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/shared/items.js';
import { cleanProgress, battleDone, storyDone, toward, describe, claim } from '../src/shared/unlocks.js';
import { PLAYABLE, BOSS, who } from '../src/shared/roster.js';

const none = { bestChain: 0, bestCombo: 0, score: 0 };
const win = (p, rival, level, times = 1) => { for (let i = 0; i < times; i++) battleDone(p, { won: true, rival, level, stats: none }); };
const has = (p, id) => { claim(p); return p.got.includes(id); };

test('everything starts locked, with a goal that can be read and reached', () => {
  const p = cleanProgress(null); assert.deepEqual(claim(p), []);
  for (const k of ITEMS) {
    assert.ok(describe(k.unlock).length > 8 && !/undefined|NaN/.test(describe(k.unlock)), k.id);
    const [have, need] = toward(k.unlock, p); assert.equal(have, 0); assert.ok(need >= 1);
    for (const id of [k.unlock.rival, k.unlock.hero].filter(Boolean)) assert.equal(who(id)?.id, id);
  }
  assert.equal(new Set(ITEMS.map((k) => describe(k.unlock))).size, ITEMS.length, 'no two items share a goal');
  for (const c of PLAYABLE) { for (const l of ['easy', 'medium', 'hard']) { win(p, c.id, l, 2); win(p, BOSS.id, l); storyDone(p, { hero: c.id, level: l, flawless: true }); } }
  p.tutorial = true; battleDone(p, { won: false, rival: 'pip', level: 'easy', stats: { bestChain: 9, bestCombo: 9, score: 1e6, used: 30 } }); battleDone(p, { won: true, rival: 'pip', level: 'easy', seconds: 100, stats: { ...none, peril: true } });
  assert.equal(claim(p).length, ITEMS.length); assert.deepEqual(claim(p), [], 'each item is announced once');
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
  play(true, 300); play(true, 300); play(false, 20, { peril: true, used: 24 }); play(true, 120); assert.ok(!['bowtie', 'scarf', 'cape', 'backpack'].some((id) => has(p, id)));
  play(true, 119.2, { used: 1 }); assert.ok(!has(p, 'scarf'), 'rounded up to 120'); assert.ok(has(p, 'backpack')); play(true, 90, { peril: true }); for (const id of ['bowtie', 'scarf', 'cape']) assert.ok(has(p, id), id);
  assert.deepEqual(cleanProgress(JSON.parse(JSON.stringify(p))), p, 'survives saving');
});
