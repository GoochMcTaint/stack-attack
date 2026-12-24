import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core/config.js';
import { Board, shapeGarbage, IDLE, FALL, CLEAR, HOVER } from '../src/core/board.js';
import { Match } from '../src/core/match.js';
import { Bot } from '../src/ai/bot.js';

const { BTN } = C;
// Build a board from strings, top row first. R B Y G, '.' is empty.
function make(rows) {
  const b = new Board(1); b.lowRows = 0;
  for (const r of b.grid) r.fill(null);
  rows.reverse().forEach((r, y) => [...r].forEach((ch, x) => { const c = 'RBYG'.indexOf(ch); if (c >= 0) b.grid[y][x] = b.block(c); }));
  return b;
}
const text = (b, n = 3) => b.grid.slice(0, n).reverse().map((r) => r.map((k) => (!k ? '.' : k.g ? '#' : 'RBYG'[k.c])).join(''));
const run = (b, n, bits = 0) => { const out = []; for (let i = 0; i < n; i++) { const a = b.step(bits); if (a) out.push(a); } return out; };
const press = (b, x, y, vertical = false) => { b.cursor = { x, y, vertical }; b.step(BTN.SWAP); };

test('start: 8 wide, 16 tall, four full rows, never three in a line', () => {
  for (let seed = 0; seed < 3000; seed++) {
    const b = new Board(seed);
    for (let y = 0; y < C.ROWS; y++) for (let x = 0; x < 8; x++) {
      assert.equal(!!b.grid[y][x], y < C.START_ROWS);
      const c = b.colorAt(x, y);
      if (c < 0) continue;
      assert.ok(!(b.colorAt(x + 1, y) === c && b.colorAt(x + 2, y) === c), `row match, seed ${seed}`);
      assert.ok(!(b.colorAt(x, y + 1) === c && b.colorAt(x, y + 2) === c), `column match, seed ${seed}`);
    }
  }
});

test('horizontal swap, and swap into empty space falls', () => {
  const b = make(['R.......', 'BYBYBYBY']);
  press(b, 0, 0); run(b, C.SWAP_TICKS);
  assert.deepEqual(text(b, 2), ['R.......', 'YBBYBYBY']);
  const d = make(['R.......', 'B.......']);
  press(d, 0, 1); run(d, 20);
  assert.deepEqual(text(d, 2), ['........', 'BR......']);
});

test('rotate turns the selector and swaps vertically', () => {
  const b = make(['R.......', 'BYBYBYBY']);
  b.cursor = { x: 0, y: 0, vertical: false };
  b.step(BTN.ROTATE); b.step(BTN.SWAP); run(b, C.SWAP_TICKS);
  assert.equal(b.cursor.vertical, true);
  assert.deepEqual(text(b, 2), ['B.......', 'RYBYBYBY']);
});

test('selector stays on the board in both orientations', () => {
  const b = new Board(3);
  run(b, 200, BTN.RIGHT); assert.equal(b.cursor.x, 6);
  b.step(BTN.ROTATE); run(b, 200, BTN.RIGHT); assert.equal(b.cursor.x, 7);
  b.step(BTN.ROTATE); assert.equal(b.cursor.x, 6);
  b.step(0); b.step(BTN.ROTATE); run(b, 200, BTN.UP); assert.equal(b.cursor.y, C.ROWS - 2);
});

test('classic clear: flash, face, pop one by one, hover, fall', () => {
  const T = C.TIMINGS.classic, b = make(['Y.......', 'RRR.....']);
  const seen = [];
  for (let t = 0; t < 200; t++) { b.step(0); for (const e of b.events) if (e.type === 'pop' || e.type === 'land') seen.push([e.type, e.x, t]); }
  const start = T.flash + T.face, end = start + 3 * T.pop;
  assert.deepEqual(seen, [['pop', 0, start], ['pop', 1, start + T.pop], ['pop', 2, start + 2 * T.pop], ['land', 0, end + T.hover + C.FALL_TICKS]]);
  assert.deepEqual(text(b, 2), ['........', 'Y.......']);
});

test('quick timing still clears in under 0.1 s', () => {
  const b = make(['Y.......', 'RRR.....']); b.T = C.TIMINGS.quick;
  b.step(0); assert.equal(b.grid[0][0].s, CLEAR);
  run(b, 5); assert.equal(b.grid[0][0].s, FALL);
  assert.ok(C.TIMINGS.quick.flash / 60 < 0.1);
});

test('a block slid under a hovering stack catches it', () => {
  const b = make(['Y.......', 'RB......', 'GYGYGYGY']);
  press(b, 0, 1); run(b, C.SWAP_TICKS); // red and blue trade places: nothing falls
  const c = make(['Y.......', '.B......']);
  c.step(0); assert.equal(c.grid[1][0].s, HOVER);
  press(c, 0, 0); run(c, 30);
  assert.deepEqual(text(c, 2), ['Y.......', 'B.......']);
});

test('stop time holds the stack, and raising by hand cancels it', () => {
  const b = make(['RRRR....']); run(b, 90);
  assert.ok(b.stop > 0); const acc = b.riseAcc;
  b.step(0); assert.equal(b.riseAcc, acc);
  b.step(BTN.RAISE); assert.equal(b.stop, 0);
  run(b, 8); assert.equal(b.rowsRisen, 1); // one press, one row
});

test('breaking one stone breaks every stone connected to it, and no others', () => {
  const b = make(['BYBYBYBY']);
  const stone = (g, x, y, w, h) => { const p = { g, x, y, w, h, s: IDLE, t: 0 }; b.pieces.push(p); for (let r = y; r < y + h; r++) for (let i = x; i < x + w; i++) b.grid[r][i] = p; return p; };
  const low = stone(1, 0, 1, 4, 1), mid = stone(2, 0, 2, 8, 2), top = stone(3, 2, 4, 3, 1);
  b.grid[1][4] = b.block(3);
  const far = stone(4, 7, 1, 1, 1); // touches mid, so it is connected too
  b.grid[0] = [0, 0, 0, 1, 2, 1, 2, 1].map((c) => b.block(c));
  b.step(0);
  assert.deepEqual([low, mid, top, far].map((p) => p.s), [CLEAR, CLEAR, CLEAR, CLEAR]);
  const c = make(['RRR.....']);
  const mk = (g, x) => { const p = { g, x, y: 0, w: 1, h: 1, s: IDLE, t: 0 }; c.pieces.push(p); c.grid[0][x] = p; return p; };
  const near = mk(1, 3), apart = mk(2, 5);
  c.step(0);
  assert.deepEqual([near.s, apart.s], [CLEAR, IDLE]);
});

test('two in a line do not clear; three send nothing; four send 3x1', () => {
  assert.equal(make(['RRB.....']).step(0), null);
  assert.deepEqual(run(make(['RRR.....']), 120), []);
  assert.deepEqual(run(make(['RRRR....']), 120), [{ w: 3, h: 1 }]);
});

test('blocks falling into a new match count as a chain', () => {
  const b = make(['Y.......', 'RRR.....', 'BYYB....'].map((r) => r));
  // Reds clear, the yellow above drops beside the other two yellows.
  const c = make(['Y.......', 'R.......', 'R.......', 'R.......']);
  c.grid[0][1] = c.block(2); c.grid[0][2] = c.block(2);
  const out = run(c, 300);
  assert.equal(c.stats.bestChain, 2);
  assert.deepEqual(out, [shapeGarbage(C.CHAIN_POINTS)]);
  run(b, 300); assert.equal(b.stats.bestChain, 1);
});

test('garbage is never larger than 8x2', () => {
  for (let p = 1; p < 500; p++) { const g = shapeGarbage(p); assert.ok(g.w <= 8 && g.h <= 2 && g.w >= 1); }
  assert.deepEqual(shapeGarbage(400), { w: 8, h: 2 });
  const b = new Board(1); b.receive(50, 9);
  assert.deepEqual([b.incoming[0].w, b.incoming[0].h], [8, 2]);
});

test('garbage drops, lands, and a match beside it cracks one row into blocks', () => {
  const b = make(['BYBYBYBY']);
  b.receive(8, 2); run(b, 200);
  assert.deepEqual(text(b, 3).slice(0, 2), ['########', '########']);
  b.grid[0] = [0, 0, 0, 1, 2, 1, 2, 1].map((c) => b.block(c));
  run(b, 150);
  assert.equal(b.pieces[0].h, 1);
  assert.ok(b.stats.cleared >= 3);
});

test('garbage resting above the top loses the match', () => {
  const b = make(Array.from({ length: C.ROWS }, (_, i) => (i % 2 ? 'BYBYBYBY' : 'RGRGRGRG')));
  b.receive(8, 1); run(b, C.GARBAGE_DELAY_TICKS + 10);
  assert.equal(b.dead, true);
});

test('an idle board eventually tops out', () => {
  const m = new Match(5);
  while (m.winner === null && m.tick < 60 * 600) m.step(0, 0);
  assert.equal(m.winner, 'draw'); // same blocks, same moment
});

test('no block or garbage is ever corrupted in full matches', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const m = new Match(seed), bots = [new Bot('hard', seed), new Bot('medium', seed)];
    while (m.winner === null && m.tick < 60 * 900) {
      if (m.tick % 200 === 0) { m.boards[0].hitWith((m.tick / 200) % 4 === 1 ? 0 : 3); m.boards[1].hitWith(m.tick % 400 ? 4 : 3); m.boards[1].receive(8, 2); }
      m.step(bots[0].update(m.boards[0]), bots[1].update(m.boards[1]));
      for (const b of m.boards) {
        const count = new Map();
        for (let y = 0; y < b.grid.length; y++) for (let x = 0; x < 8; x++) {
          const k = b.grid[y][x];
          if (k?.g) { count.set(k, (count.get(k) || 0) + 1); assert.ok(x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h); }
        }
        assert.equal(count.size, b.pieces.length);
        const rows = new Map(); // every vine sits in exactly one row
        b.grid.forEach((r, y) => r.forEach((k) => { if (k?.v) { assert.equal(rows.get(k.v) ?? y, y); rows.set(k.v, y); } }));
        for (const [p, n] of count) assert.equal(n, p.w * p.h);
      }
    }
    assert.notEqual(m.winner, null);
  }
});

test('countdown: selector moves, nothing else does', () => {
  const m = new Match(9), before = text(m.boards[0], 7);
  for (let i = 0; i < C.COUNTDOWN_TICKS; i++) m.step(i === 5 ? BTN.LEFT : i % 2 ? BTN.SWAP : 0, 0);
  assert.equal(m.boards[0].cursor.x, 2);
  assert.deepEqual(text(m.boards[0], 7), before);
  assert.equal(m.clock, 0);
});

test('same seed and inputs give the same match', () => {
  const play = () => {
    const m = new Match(42), bots = [new Bot('hard', 1), new Bot('medium', 2)];
    while (m.winner === null) m.step(bots[0].update(m.boards[0]), bots[1].update(m.boards[1]));
    return [m.tick, m.winner, m.hash()];
  };
  assert.deepEqual(play(), play());
});

test('difficulties are ordered', () => {
  const wins = (a, b) => {
    let n = 0;
    for (let s = 1; s <= 20; s++) {
      const m = new Match(s), bots = [new Bot(a, s), new Bot(b, s + 99)];
      while (m.winner === null) m.step(bots[0].update(m.boards[0]), bots[1].update(m.boards[1]));
      if (m.winner === 0) n++;
    }
    return n;
  };
  assert.ok(wins('medium', 'easy') >= 14);
  assert.ok(wins('hard', 'medium') >= 14);
});

test('shoves: 5+ combos and x4+ chains push the rival up by whole rows', () => {
  assert.deepEqual([3, 4, 5, 6, 7, 8, 9, 12].map(C.comboPush), [0, 0, 1, 1, 2, 2, 3, 3]);
  for (const [cells, rows] of [['RRRR....', 0], ['RRRRR...', 1], ['RRRRRRR.', 2], ['RRRRRRRR', 2]]) {
    const m = new Match(3), [a, b] = m.boards; for (let i = 0; i < C.COUNTDOWN_TICKS; i++) m.step(0, 0);
    for (const r of a.grid) r.fill(null); a.lowRows = 0; [...cells].forEach((c, x) => { if (c === 'R') a.grid[0][x] = a.block(0); });
    b.stop = 1e6; let i = 0; // hold the rival still so only the shove moves it
    for (; i < 400; i++) m.step(0, 0);
    assert.equal(b.rowsRisen, rows, cells);
  }
});

test('a short stack refills quickly, a tall one does not', () => {
  const low = new Board(1); for (let y = 1; y < C.LOW_ROWS; y++) low.grid[y].fill(null);
  run(low, 200); assert.ok(low.grid[C.LOW_ROWS - 1].some(Boolean)); assert.ok(low.rowsRisen >= 3);
  const tall = new Board(1); run(tall, 200); assert.equal(tall.rowsRisen, 0);
});

test('new rows never contain a pair side by side', () => {
  const b = new Board(8);
  for (let i = 0; i < 400; i++) { const r = b.makeRow(); r.forEach((c, x) => assert.notEqual(c, r[x + 1])); }
});
