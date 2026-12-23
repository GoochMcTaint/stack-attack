#!/usr/bin/env node
// Runs matches with no display. Examples:
//   node headless/cli.js --p1 hard --p2 easy --games 20
//   node headless/cli.js --p1 medium --p2 medium --seed 7 --watch
import { Match } from '../src/core/match.js';
import { Bot, DIFFICULTY } from '../src/ai/bot.js';
import { COLS, ROWS, TICKS_PER_SECOND } from '../src/core/config.js';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? fallback : process.argv[i + 1];
};
const p = [arg('p1', 'medium'), arg('p2', 'medium')];
const games = +arg('games', 1), seed0 = +arg('seed', 1), max = +arg('max-minutes', 15) * 3600;
const watch = process.argv.includes('--watch');
for (const d of p) if (DIFFICULTY[d] === undefined) { console.error(`Difficulty must be one of: ${Object.keys(DIFFICULTY).join(', ')}`); process.exit(1); }

const glyph = ['\x1b[41m G\x1b[0m', '\x1b[44m B\x1b[0m', '\x1b[43m S\x1b[0m', '\x1b[42m F\x1b[0m'];
function draw(m) {
  let s = '\x1b[H\x1b[2J';
  for (let y = ROWS - 1; y >= 0; y--) {
    s += m.boards.map((b) => '|' + b.grid[y].map((k, x) => {
      const cur = b.cursor, on = (x === cur.x && y === cur.y) ||
        (cur.vertical ? x === cur.x && y === cur.y + 1 : x === cur.x + 1 && y === cur.y);
      const g = !k ? '  ' : k.g ? '##' : glyph[k.c] || '\x1b[45m' + ' ' + 'fbsrv'[k.c - 10] + '\x1b[0m';
      return on ? `\x1b[7m${!k ? '[]' : k.g ? '##' : ('GBSF'[k.c] || '*') + ' '}\x1b[0m` : g;
    }).join('') + '|').join('   ') + '\n';
  }
  process.stdout.write(s + `${p[0].padEnd(COLS * 2 + 5)}${p[1]}   ${(m.clock / 60).toFixed(1)}s\n`);
}

const wins = [0, 0]; let draws = 0, time = 0;
for (let i = 0; i < games; i++) {
  const seed = seed0 + i, m = new Match(seed);
  const bots = [new Bot(p[0], seed * 2 + 1), new Bot(p[1], seed * 2 + 2)];
  while (m.winner === null && m.tick < max) {
    m.step(bots[0].update(m.boards[0]), bots[1].update(m.boards[1]));
    if (watch && m.tick % 4 === 0) { draw(m); await new Promise((r) => setTimeout(r, 4000 / TICKS_PER_SECOND)); }
  }
  if (typeof m.winner === 'number') wins[m.winner]++; else draws++;
  time += m.clock;
  const st = m.boards.map((b) => `score ${b.stats.score}, cleared ${b.stats.cleared}, chain ${b.stats.bestChain}, sent ${b.stats.sent}`);
  console.log(JSON.stringify({ seed, winner: m.winner === null ? 'timeout' : m.winner === 'draw' ? 'draw' : `P${m.winner + 1} ${p[m.winner]}`,
    seconds: +(m.clock / 60).toFixed(1), p1: st[0], p2: st[1], hash: m.hash() }));
}
if (games > 1) console.log(`P1 ${p[0]}: ${wins[0]}  P2 ${p[1]}: ${wins[1]}  draw/timeout: ${draws}  average ${(time / games / 60).toFixed(0)}s`);
