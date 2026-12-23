import test from 'node:test';
import assert from 'node:assert/strict';
import { matchScore } from '../src/core/config.js';
import { Match } from '../src/core/match.js';
import { Bot } from '../src/ai/bot.js';

test('100 for three blocks, 100 more for each extra, and chains take off', () => {
  assert.deepEqual([3, 4, 5, 8].map((n) => matchScore(n)), [100, 200, 300, 600]);
  assert.equal(matchScore(3, 2), 400); assert.equal(matchScore(5, 4), 9600);
  const chain = (n) => Array.from({ length: n }, (_, i) => matchScore(3, i + 1)).reduce((a, b) => a + b);
  assert.ok(chain(8) > 100_000 && chain(11) > 1_000_000, `${chain(8)} ${chain(11)}`);
  for (let n = 2; n < 20; n++) assert.ok(matchScore(3, n) > matchScore(3, n - 1));
});

test('the score is the sum of every clear, and both sides of a match agree on it', () => {
  const play = () => {
    const m = new Match(77, { level: 1 }), bots = [new Bot(1, 5), new Bot(0.5, 6)], sums = [0, 0]; let chains = 0, pops = 0, blocks = 0;
    for (let t = 0; t < 60 * 90 && m.winner === null; t++) {
      m.step(...bots.map((b, i) => b.update(m.boards[i])));
      m.boards.forEach((b, i) => { for (const e of b.events) { if (e.type === 'clear') { sums[i] += e.score; blocks += e.size; assert.equal(e.score, matchScore(e.size, e.chain)); if (e.chain > 1) chains++; } if (e.type === 'pop' && !e.bomb && e.c < 10) pops++; } b.events = []; });
    }
    m.boards.forEach((b, i) => assert.equal(b.stats.score, sums[i]));
    assert.ok(chains > 0 && sums[0] > 1000); assert.ok(blocks - pops < 30, 'every scored block pops, so its points can fly');
    return sums.join();
  };
  assert.equal(play(), play());
});
