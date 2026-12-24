import { COLS, ROWS, BTN, MATCH_MIN, POWERS, POWER_BASE, comboPoints, comboPush, chainPush, CHAIN_POINTS } from '../core/config.js';
import { IDLE } from '../core/board.js';
import { Rng } from '../core/rng.js';

// The CPU plays through the same button bitmask as a human and sees only its own board.
// Skill is a number so the campaign can climb smoothly between the three difficulties.
//   moveEvery: ticks per cursor step.  think: pause after each swap.  miss: chance to hesitate.
//   best: chance to take the best match, not a random one.  deep: chance to look two swaps ahead.
//   raiseBelow: raises its stack when shorter than this.
//   patience: below this height it passes on plain matches of three and waits for something bigger.
// The CPU waits while its blocks clear. Letting it move then made it weaker: it broke its own chains.
export const DIFFICULTY = { easy: 0, medium: 0.5, hard: 1 };
const SKILL = [
  { at: -0.5, moveEvery: 30, think: 190, miss: 0.5, best: 0, deep: 0, raiseBelow: 0, patience: 0 },
  { at: 0, moveEvery: 21, think: 120, miss: 0.35, best: 0, deep: 0, raiseBelow: 0, patience: 0 },
  { at: 0.5, moveEvery: 18, think: 108, miss: 0.27, best: 0.42, deep: 0, raiseBelow: 0, patience: 0 },
  { at: 1, moveEvery: 11, think: 54, miss: 0.05, best: 1, deep: 0.2, raiseBelow: 0, patience: 0 },
  { at: 1.4, moveEvery: 2, think: 2, miss: 0, best: 1, deep: 1, raiseBelow: 0, patience: 0 },
];
export function skillConfig(skill) {
  const v = Math.max(SKILL[0].at, Math.min(SKILL.at(-1).at, skill));
  const i = Math.max(1, SKILL.findIndex((k) => k.at >= v)), a = SKILL[i - 1], b = SKILL[i];
  const f = (v - a.at) / (b.at - a.at), mix = (k) => a[k] + (b[k] - a[k]) * f;
  return {
    moveEvery: Math.round(mix('moveEvery')), think: Math.round(mix('think')), miss: mix('miss'),
    best: mix('best'), deep: mix('deep'), raiseBelow: Math.round(mix('raiseBelow')), patience: Math.round(mix('patience')),
  };
}

const EMPTY = -1, GARBAGE = -2, BUSY = -3, VINE = -4; // BUSY: mid-animation, cannot be moved
const at = (x, y) => y * COLS + x;

export class Bot {
  // difficulty: 'easy', 'medium', 'hard', or a skill number.
  constructor(difficulty = 'medium', seed = 1) {
    const skill = typeof difficulty === 'number' ? difficulty : DIFFICULTY[difficulty];
    this.cfg = skill === undefined ? null : skillConfig(skill);
    if (!this.cfg) throw new Error(`Unknown difficulty: ${difficulty}`);
    this.rng = new Rng(seed ^ 0x2545f491);
    this.wait = 40;
    this.plan = null;
    this.tapped = false;
    this.holding = 0; // ticks a power-up has been held
    this.armed = 0; // ticks its special has been ready
  }

  // Returns the buttons held this tick.
  update(board) {
    if (board.frozen || board.nap) return 0;
    this.holding = board.held === null ? 0 : this.holding + 1;
    this.armed = board.ready ? this.armed + 1 : 0;
    if (this.tapped) { this.tapped = false; return 0; } // release between taps
    if (this.armed && this.wantsSpecial(board)) { this.tapped = true; return BTN.SPECIAL; }
    if (this.wait > 0) { this.wait--; return 0; }
    if (this.holding && this.wantsPower(board)) { this.tapped = true; this.wait = this.cfg.think; this.holding = 1; return BTN.POWER; }
    if (!this.plan) {
      if (board.busy) return 0;
      const g = snapshot(board);
      const top = height(g);
      if (top < this.cfg.raiseBelow && !board.stop && !board.incoming.length) return BTN.RAISE;
      if (this.rng.int(1000) < (board.gray ? 0.55 + this.cfg.miss * 0.45 : this.cfg.miss) * 1000) { this.wait = this.cfg.think; return 0; }
      const move = this.choose(g, board.cursor, top, board.held === null);
      if (move === 'raise') return board.stop ? 0 : BTN.RAISE;
      if (!move) { this.wait = 10; return 0; }
      this.plan = { ...move, risen: board.rowsRisen, ttl: 40 };
    }
    return this.follow(board);
  }

  // Used after a pause that shrinks with skill. Never Forget waits a while for a power-up worth repeating.
  wantsSpecial(board) { return this.armed > 40 + this.cfg.think * 2 && (board.ability !== 'forget' || board.held !== null || this.armed > 900); }

  // Bombs are saved for trouble; the rest are thrown after a pause that shrinks with skill.
  wantsPower(board) {
    if (POWERS[board.held] === 'bomb') return height(snapshot(board)) > ROWS * 0.55 || this.holding > 1500;
    if (POWERS[board.held] === 'pinball') return !board.ball && (height(snapshot(board)) > ROWS * 0.4 || this.holding > 600);
    return this.holding > 60 + this.cfg.think * 6;
  }

  follow(board) {
    const p = this.plan, cur = board.cursor;
    const y = p.y + board.rowsRisen - p.risen; // the target rides up with the stack
    let bit;
    if (cur.vertical !== p.v) bit = BTN.ROTATE;
    else if (cur.x < p.x) bit = BTN.RIGHT;
    else if (cur.x > p.x) bit = BTN.LEFT;
    else if (cur.y < y) bit = BTN.UP;
    else if (cur.y > y) bit = BTN.DOWN;
    else { bit = BTN.SWAP; this.plan = null; }
    if (this.plan && --p.ttl <= 0) this.plan = null;
    // Reversed controls: even a good CPU only remembers half the time.
    if (board.roll && this.rng.int(1000) >= 480 + this.cfg.miss * 550) bit = { [BTN.LEFT]: BTN.RIGHT, [BTN.RIGHT]: BTN.LEFT, [BTN.UP]: BTN.DOWN, [BTN.DOWN]: BTN.UP }[bit] || bit;
    this.tapped = true;
    this.wait = this.plan ? this.cfg.moveEvery - 2 : this.cfg.think;
    return bit;
  }

  choose(g, cur, top, wantsPower) {
    const danger = top > ROWS * 0.6;
    const near = (m) => Math.abs(m.x - cur.x) + Math.abs(m.y - cur.y);
    const options = [];
    const value = (r, m) =>
      r.points * 12 + r.push * 18 + r.cleared * 2 + r.garbage * (danger ? 40 : 14) + (danger ? m.y : 0) + (r.power && wantsPower ? 16 : 0) + (r.vine ? 26 : 0) - near(m) * 0.6 + this.rng.int(100) / 20; // small noise so equal bots differ
    const all = swaps(g, top);
    for (const m of all) {
      const r = trySwap(g, m);
      if (r) options.push({ m, v: value(r, m), worth: r.points || r.garbage || r.vine || (r.power && wantsPower) });
    }
    if (!danger && this.rng.int(1000) < this.cfg.deep * 1000) {
      for (const m of all) {
        const g2 = g.slice();
        applySwap(g2, m);
        if (settle(g2) || findMatches(g2)) continue; // only quiet set-up moves
        for (const n of all) {
          if (Math.abs(n.x - m.x) > 2 || Math.abs(n.y - m.y) > 3) continue;
          const r = trySwap(g2, n);
          if (r) options.push({ m, v: value(r, m) - 14, worth: r.points || r.garbage || r.vine || (r.power && wantsPower) });
        }
      }
    }
    // A patient CPU skips plain matches of three while its stack is low: it brings up more
    // blocks instead and waits for a combo or chain worth sending.
    if (top < this.cfg.patience && !options.some((o) => o.worth)) return 'raise';
    if (options.length) {
      if (this.rng.int(1000) >= this.cfg.best * 1000) return options[this.rng.int(options.length)].m;
      return options.reduce((a, b) => (b.v > a.v ? b : a)).m;
    }
    return gather(g, top, near) || flatten(g);
  }
}

function snapshot(board) {
  const g = new Int8Array(COLS * ROWS).fill(EMPTY);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const k = board.grid[y][x];
    if (k) g[at(x, y)] = k.g ? GARBAGE : k.v ? VINE : k.s !== IDLE ? BUSY : k.c;
  }
  return g;
}

function height(g) {
  for (let y = ROWS - 1; y >= 0; y--) for (let x = 0; x < COLS; x++) if (g[at(x, y)] !== EMPTY) return y + 1;
  return 0;
}

function swaps(g, top) {
  const out = [];
  for (let y = 0; y < top; y++) for (let x = 0; x < COLS; x++) {
    const a = g[at(x, y)];
    if (a <= GARBAGE) continue;
    if (x + 1 < COLS) { const b = g[at(x + 1, y)]; if (b > GARBAGE && a !== b) out.push({ x, y, v: false }); }
    if (y + 1 < top) { const b = g[at(x, y + 1)]; if (a >= 0 && b >= 0 && a !== b) out.push({ x, y, v: true }); }
  }
  return out;
}

function applySwap(g, m) {
  const i = at(m.x, m.y), j = m.v ? i + COLS : i + 1;
  const t = g[i]; g[i] = g[j]; g[j] = t;
  return [i, j];
}

function lineAt(g, i) {
  const c = g[i];
  if (c < 0 || c >= POWER_BASE) return false;
  const x = i % COLS, y = (i - x) / COLS;
  let run = 1;
  for (let k = x + 1; k < COLS && g[at(k, y)] === c; k++) run++;
  for (let k = x - 1; k >= 0 && g[at(k, y)] === c; k--) run++;
  if (run >= MATCH_MIN) return true;
  run = 1;
  for (let k = y + 1; k < ROWS && g[at(x, k)] === c; k++) run++;
  for (let k = y - 1; k >= 0 && g[at(x, k)] === c; k--) run++;
  return run >= MATCH_MIN;
}

// Drop loose blocks. Returns true if anything moved. Garbage is treated as fixed.
function settle(g) {
  let moved = false;
  for (let x = 0; x < COLS; x++) {
    let floor = 0;
    for (let y = 0; y < ROWS; y++) {
      const v = g[at(x, y)];
      if (v <= GARBAGE) floor = y + 1;
      else if (v !== EMPTY) {
        if (y !== floor) { g[at(x, floor)] = v; g[at(x, y)] = EMPTY; moved = true; }
        floor++;
      }
    }
  }
  return moved;
}

function findMatches(g) {
  let hit = null;
  for (let i = 0; i < g.length; i++) if (lineAt(g, i)) (hit ||= []).push(i);
  return hit;
}

// Play out one swap, chains included. Returns null if it clears nothing.
function trySwap(g0, m) {
  const i = at(m.x, m.y), j = m.v ? i + COLS : i + 1;
  const solid = g0[i] >= 0 && g0[j] >= 0;
  if (solid) { // nothing falls, so checking the two swapped cells is enough
    applySwap(g0, m);
    const ok = lineAt(g0, i) || lineAt(g0, j);
    applySwap(g0, m);
    if (!ok) return null;
  }
  const g = g0.slice();
  applySwap(g, m);
  settle(g);
  let cleared = 0, points = 0, push = 0, garbage = 0, power = 0, vine = 0, chain = 0, hit;
  while ((hit = findMatches(g))) {
    chain++;
    cleared += hit.length;
    push += comboPush(hit.length) + chainPush(chain);
    points += comboPoints(hit.length) + (chain > 1 ? CHAIN_POINTS : 0);
    for (const h of hit) {
      const x = h % COLS;
      if ((x > 0 && g[h - 1] === GARBAGE) || (x < COLS - 1 && g[h + 1] === GARBAGE) ||
          g[h + COLS] === GARBAGE || g[h - COLS] === GARBAGE) garbage = 1;
    }
    for (const h of hit) for (const n of [h % COLS ? h - 1 : -1, h % COLS < COLS - 1 ? h + 1 : -1, h + COLS, h - COLS])
      if (g[n] === VINE) vine = 1;
      else if (g[n] >= POWER_BASE) { power = 1; g[n] = EMPTY; }
    for (const h of hit) g[h] = EMPTY;
    settle(g);
  }
  return chain ? { cleared, points, push, garbage, power, vine } : null;
}

// No quick match: pull one color together in a column across three rows.
function gather(g, top, near) {
  let best = null, bestCost = 1e9;
  for (let y = 0; y + 2 < top; y++) for (let c = 0; c < 4; c++) for (let x = 0; x < COLS; x++) {
    let cost = 0, first = null;
    for (let r = y; r < y + 3 && cost < 1e6; r++) {
      let d = 1e6, from = -1;
      for (let k = 0; k < COLS; k++) {
        if (g[at(k, r)] !== c || Math.abs(k - x) >= d) continue;
        let open = true;
        for (let q = Math.min(k, x); q <= Math.max(k, x); q++) if (g[at(q, r)] < 0) open = false;
        if (open) { d = Math.abs(k - x); from = k; }
      }
      cost += d;
      if (d > 0 && d < 1e6 && !first) first = { x: from < x ? from : from - 1, y: r, v: false };
    }
    if (!first || cost >= 1e6) continue;
    cost += near(first) * 0.2;
    if (cost < bestCost) { bestCost = cost; best = first; }
  }
  return best;
}

// Last resort: knock the tallest column over into a lower neighbour.
function flatten(g) {
  const h = [];
  for (let x = 0; x < COLS; x++) { let y = ROWS; while (y > 0 && g[at(x, y - 1)] === EMPTY) y--; h.push(y); }
  let best = null, drop = 1;
  for (let x = 0; x < COLS; x++) for (const n of [x - 1, x + 1]) {
    if (n < 0 || n >= COLS || !h[x] || g[at(x, h[x] - 1)] < 0 || h[x] - h[n] <= drop) continue;
    drop = h[x] - h[n];
    best = { x: Math.min(x, n), y: h[x] - 1, v: false };
  }
  return best;
}
