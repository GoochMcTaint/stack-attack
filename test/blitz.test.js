import test from 'node:test';
import assert from 'node:assert/strict';
import { WAYS, blitzBattle, blitzGoals } from '../src/shared/blitz.js';
import { PLAYABLE } from '../src/shared/roster.js';
import { Match } from '../src/core/match.js';
import { Bot } from '../src/ai/bot.js';
import { COUNTDOWN_TICKS, START_ROWS } from '../src/core/config.js';

const start = (way, seed = 3) => new Match(seed, blitzBattle('pip', way, 'easy', 0.5));

test('rivals are random and never yourself; targets rise with difficulty and time', () => {
  const met = new Set(Array.from({ length: 100 }, (_, i) => blitzBattle('pip', '3', 'easy', i / 100).rival)); assert.equal(met.size, PLAYABLE.length - 1); assert.ok(!met.has('pip'));
  for (const way of Object.keys(WAYS)) for (const d of ['easy', 'medium', 'hard']) { const [a, b] = blitzGoals(way, d); assert.ok(b > a); }
  for (const d of ['easy', 'medium', 'hard']) assert.ok(blitzGoals('5', d)[0] > blitzGoals('3', d)[0]);
});

test('timed: ends on the second, whatever the rival scored, and overflowing only clears the board', () => {
  const m = start('3'); m.boards[0].stats.score = 500; m.boards[1].stats.score = 9e6; let cleared = 0;
  while (m.winner === null) { m.step(0, 0); if (m.boards[0].events.some((e) => e.type === 'overflow')) { cleared++; const b = m.boards[0]; assert.ok(b.grid[START_ROWS - 1].every(Boolean)); assert.ok(!b.grid[START_ROWS].some(Boolean)); assert.equal(b.stats.score, 500); } }
  assert.equal(m.clock, 180 * 60); assert.ok(cleared > 0, 'an idle board overflows'); assert.equal(m.winner, 0); assert.ok(!m.boards[0].dead);
});

test('survival: the third overflow ends it, whatever the rival does', () => {
  const m = start('survival'); const left = [];
  while (m.winner === null) { m.step(0, 0); for (const e of m.boards[0].events) if (e.type === 'overflow') left.push(e.left); }
  assert.deepEqual(left, [2, 1]); assert.equal(m.winner, 0); assert.ok(m.boards[0].dead && !m.boards[1].dead); assert.equal(m.boards[0].lives, 0);
});

test('two speed levels faster every minute, and only in Blitz', () => {
  const m = start('5'), at = []; while (m.clock < 185 * 60) { m.step(0, 0); if (m.clock % 3600 === 1800) at.push(m.boards[0].level); } assert.deepEqual(at, [0, 2, 4]);
  const plain = new Match(3, { level: 0 }); while (plain.tick < COUNTDOWN_TICKS + 26 * 60) plain.step(0, 0); assert.equal(plain.boards[0].level, 1);
});

test('a whole Blitz between computer players holds together', () => {
  const m = new Match(8, blitzBattle('pip', 'survival', 'hard', 0.2)), a = new Bot(0.4, 1), b = new Bot(1, 2); while (m.winner === null && m.tick < 120000) m.step(a.update(m.boards[0]), b.update(m.boards[1])); assert.equal(m.winner, 0); assert.ok(m.boards[0].dead);
});
