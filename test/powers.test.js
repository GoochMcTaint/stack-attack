import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core/config.js';
import { Board, IDLE, SWAP, CLEAR } from '../src/core/board.js';
import { Match } from '../src/core/match.js';

const { BTN, POWERS } = C, P = (n) => C.POWER_BASE + POWERS.indexOf(n);
const clear = (b) => { for (const r of b.grid) r.fill(null); b.pieces = []; b.lowRows = 0; return b; };
const row = (b, y, cs) => cs.forEach((c, x) => { b.grid[y][x] = c === null ? null : b.block(c); });
const run = (b, n, bits = 0) => { for (let i = 0; i < n; i++) b.step(bits); };
const ready = () => { const m = new Match(4); for (let i = 0; i < C.COUNTDOWN_TICKS; i++) m.step(0, 0); return m; };

test('power-ups arrive in new rows, the same for both players, never at the start', () => {
  const a = new Board(5), b = new Board(5); let seen = 0;
  assert.ok(a.grid.flat().every((k) => !k || k.c < 10));
  for (let i = 0; i < 120; i++) { const r = a.makeRow(), q = b.makeRow(); assert.deepEqual(r, q); const n = r.filter((c) => c >= 10).length; assert.ok(n <= 1); seen += n; }
  assert.ok(seen >= 28 && seen <= 62, `${seen} in 120 rows`);
});

test('a match beside one collects it; power-ups never match each other', () => {
  const b = clear(new Board(1));
  row(b, 0, [0, 0, 0, P('bomb'), 1, 2, 1, 2]);
  b.step(0); assert.equal(POWERS[b.held], 'bomb'); assert.equal(b.grid[0][3].s, CLEAR);
  run(b, 120); assert.equal(b.grid[0][3], null);
  const c = clear(new Board(1)); row(c, 0, [P('bomb'), P('bomb'), P('bomb'), null, null, null, null, null]);
  c.step(0); assert.equal(c.grid[0][0].s, IDLE); assert.equal(c.held, null);
});

test('a second one never replaces the one you hold', () => {
  const b = clear(new Board(1)); b.held = POWERS.indexOf('freeze');
  row(b, 0, [0, 0, 0, P('surge'), 1, 2, 1, 2]);
  b.step(0);
  assert.equal(POWERS[b.held], 'freeze'); assert.equal(b.events.find((e) => e.type === 'collect').kept, false);
  run(b, 120); assert.equal(b.grid[0][3], null);
});

test('freeze: the rival cannot move or rotate for exactly one second', () => {
  const m = ready(), [a, b] = m.boards; a.held = 0;
  m.step(BTN.POWER, 0); assert.equal(a.held, null); assert.equal(b.freeze, 0);
  for (let i = 0; i < C.POWER_FLIGHT_TICKS; i++) m.step(0, 0);
  const x = b.cursor.x; let stuck = 0;
  while (b.cursor.x === x && stuck < 200) { m.step(0, stuck % 2 ? BTN.LEFT : 0); if (b.freeze) assert.equal(b.cursor.x, x); stuck++; }
  assert.ok(Math.abs(stuck - C.FREEZE_TICKS) <= 2, `${stuck} ticks`);
  assert.equal(a.freeze, 0);
});

test('scramble: same blocks, new places, no free matches', () => {
  for (let seed = 1; seed < 200; seed++) {
    const b = new Board(seed), before = b.grid.flat().filter(Boolean).map((k) => k.c);
    b.scramble(); assert.equal(b.grid[0][0].s, SWAP);
    const after = b.grid.flat().filter(Boolean).map((k) => k.c);
    assert.notDeepEqual(after, before); assert.deepEqual([...after].sort(), [...before].sort());
    run(b, C.SCRAMBLE_TICKS + 2); assert.equal(b.stats.cleared, 0, `seed ${seed}`);
  }
});

test('surge: about three rows in five seconds, at any speed, straight through clears and stop time', () => {
  for (const level of [0, 11]) {
    const b = new Board(2, level); b.surge = C.SURGE_TICKS; b.stop = 200; run(b, 300);
    assert.ok(b.rowsRisen >= 3 && b.rowsRisen <= 4, `${b.rowsRisen} rows at level ${level}`); assert.equal(b.surge, 0);
  }
  const clears = (surge) => { const b = clear(new Board(2)); row(b, 0, [0, 0, 0, 1, 2, 1, 2, 1]); b.surge = surge; run(b, 50); return b.riseAcc + b.rowsRisen * C.RISE_UNITS; };
  assert.equal(clears(0), 0); assert.ok(clears(300) > C.RISE_UNITS * 0.45);
});

test('bomb: clears a 3 x 3 area on your own board and breaks stone it touches', () => {
  const m = ready(), [a, b] = m.boards; a.held = 1;
  const count = (q) => q.grid.flat().filter(Boolean).length, n = count(a), other = count(b);
  m.step(BTN.POWER, 0); assert.equal(a.held, null);
  assert.equal(a.grid.flat().filter((k) => k?.bomb).length, 9);
  for (let i = 0; i < C.BOMB_FUSE_TICKS; i++) m.step(0, 0);
  assert.equal(count(a), n - 9); assert.equal(count(b), other);
  const c = clear(new Board(1)); c.held = 1; c.step(BTN.POWER); assert.equal(POWERS[c.held], 'bomb'); // empty board: kept
  row(c, 0, [0, 1, 0, 1, 0, 1, 0, 1]);
  const p = { g: 1, x: 0, y: 1, w: 8, h: 2, s: IDLE, t: 0 }; c.pieces.push(p); for (const y of [1, 2]) for (let x = 0; x < 8; x++) c.grid[y][x] = p;
  c.step(0); c.step(BTN.POWER); assert.equal(p.s, CLEAR);
});

test('nothing can be used during the countdown', () => {
  const m = new Match(4); m.boards[0].held = 0; m.step(BTN.POWER, 0); assert.equal(m.boards[0].held, 0);
});

test('vines: tie up one whole row until a match beside it', () => {
  const m = ready(), [a, b] = m.boards; a.held = POWERS.indexOf('vine');
  m.step(BTN.POWER, 0); for (let i = 0; i < C.POWER_FLIGHT_TICKS; i++) m.step(0, 0);
  const tied = (q) => q.grid.map((r, y) => [y, r.filter((k) => k?.v).length]).filter(([, n]) => n);
  assert.equal(tied(b).length, 1); assert.equal(tied(b)[0][1], 8); assert.ok(tied(b)[0][0] > 0); assert.equal(tied(a).length, 0);
  for (let i = 0; i < 1200 && m.winner === null; i++) m.step(0, 0);
  assert.equal(tied(b).length, 1, 'time does not free it');

  const c = clear(new Board(1)), R = 0, B = 1, Y = 2, G = 3;
  row(c, 0, [B, Y, B, Y, B, Y, B, Y]); row(c, 1, [R, R, R, G, G, G, B, B]); row(c, 2, [G, G, Y, G, B, Y, B, Y]);
  for (const k of c.grid[1]) k.v = 1;
  run(c, 5); assert.equal(c.stats.cleared, 0, 'tied blocks do not match');
  for (const [x, y, vertical] of [[2, 1, false], [2, 1, true], [2, 0, true]]) { c.cursor = { x, y, vertical }; c.step(0); c.step(BTN.SWAP); assert.ok(c.events.some((e) => e.type === 'stuck')); }
  c.held = 1; c.grid[1].forEach((k) => assert.equal(k.v, 1)); c.step(0); c.step(BTN.POWER); assert.ok(c.grid[1].every((k) => k.v === 1 && !k.bomb), 'bombs do not cut it');
  const d = clear(new Board(1)); row(d, 0, [B, Y, B, Y, B, Y, B, Y]); row(d, 1, [R, G, R, G, R, G, R, G]); row(d, 2, [G, G, Y, G, B, Y, B, Y]);
  for (const k of d.grid[1]) k.v = 1;
  d.cursor = { x: 2, y: 2, vertical: false }; d.step(BTN.SWAP); run(d, C.SWAP_TICKS + 1);
  assert.equal(tied(d).length, 0, 'a match on top cuts it free'); assert.equal(d.stats.cleared, 3);
});

test('vines: the row stays level, falling only when nothing holds it up', () => {
  const b = clear(new Board(1)); row(b, 0, [1, null, null, null, null, null, null, null]); row(b, 3, [0, 1, 0, 1, 0, 1, 0, 1]); row(b, 4, [2, 3, 2, 3, 2, 3, 2, 3]);
  for (const k of b.grid[3]) k.v = 5;
  run(b, 60);
  assert.ok(b.grid[1].every((k) => k?.v === 5)); assert.ok(b.grid[2].every((k) => k && !k.v)); assert.equal(b.grid[0].filter(Boolean).length, 1);
});

test('colorblind: gray for six seconds, a flight later, and nothing about the blocks changes', () => {
  const m = ready(), [a, b] = m.boards; a.held = POWERS.indexOf('colorblind'); const before = JSON.stringify(b.grid.map((r) => r.map((k) => k?.c)));
  m.step(BTN.POWER, 0); for (let i = 0; i < C.POWER_FLIGHT_TICKS; i++) m.step(0, 0);
  assert.ok(b.gray > C.COLORBLIND_TICKS - 3); assert.equal(a.gray, 0); assert.equal(JSON.stringify(b.grid.map((r) => r.map((k) => k?.c))), before);
  for (let i = 0; i < C.COLORBLIND_TICKS; i++) m.step(0, 0); assert.equal(b.gray, 0);
});

test('pinball: ends after 5 seconds or 10 blocks, fades, stays on the board, and is the same every time', () => {
  const play = (seed) => {
    const b = new Board(seed, 1); b.held = POWERS.indexOf('pinball'); b.step(BTN.POWER); assert.equal(b.held, null); assert.ok(b.ball);
    let n = 1, fade = 0, broke = 0; const first = b.ball;
    while (b.ball) {
      assert.ok(b.ball.x > 0 && b.ball.x < C.COLS * C.BALL_UNIT && b.ball.y > 0 && b.ball.y < (C.ROWS + 2) * C.BALL_UNIT, `seed ${seed} at ${b.ball.x},${b.ball.y}`);
      if (b.ball.fade) fade++; broke = C.PINBALL_BLOCKS - b.ball.left; b.step(0); assert.ok(++n < 400);
    }
    assert.equal(fade, C.PINBALL_FADE); assert.ok(first.left === 0 || first.t === 0); assert.ok(broke <= 10);
    return { n, broke, hash: b.hash(7) };
  };
  const all = Array.from({ length: 60 }, (_, i) => play(i + 1)), mean = all.reduce((s, r) => s + r.broke, 0) / 60;
  assert.ok(mean > 5, `breaks ${mean} on average`); assert.ok(all.some((r) => r.broke === 10)); assert.deepEqual(play(9), all[8]);
  const c = clear(new Board(1)); c.held = POWERS.indexOf('pinball'); c.ball = { x: 2000, y: 9000, vx: 90, vy: 0, t: 50, left: 5, fade: 0 }; c.step(BTN.POWER); assert.equal(POWERS[c.held], 'pinball', 'one ball at a time');
  console.log('# pinball breaks', mean.toFixed(1));
});
