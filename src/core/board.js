import * as C from './config.js';
import { Rng } from './rng.js';

const { COLS, ROWS, BTN } = C;
const H = ROWS + C.HIDDEN_ROWS;

export const IDLE = 0, SWAP = 1, FALL = 2, CLEAR = 3, HOVER = 4;

// One player's board. Row 0 is the bottom. grid[y][x] is null, a block, or a garbage
// piece (every cell a piece covers points at the same object).
// block:   { c: color, s: state, t: ticks left, ch: chain flag, dx, dy: swap direction }
// A block tied up by vines has v: the id its whole row shares. The row moves as one piece, and
// cannot be swapped or matched until a match beside it cuts it free.
// garbage: { g: id, x, y, w, h, s, t }, plus while breaking: colors[], at[] (one per column)
// A clearing block also has p: it pops when t reaches p, and leaves the board when t reaches 0.
export class Board {
  constructor(seed, level = 0) {
    this.baseLevel = level; // speed level the match starts at
    this.mods = { ...C.MODS }; this.wards = 0; // perks, see MODS
    this.extra = 0; this.bonded = 0; this.waited = 0; this.eaten = 0; // attack points from bonded matches, how many so far, ticks since raising, stone broken
    this.lives = 0; // Blitz: overflows left, each of which clears the board. 0 is an ordinary match
    this.petrify = 0; this.petrifyAt = 0; // the boss on Hard: Petrify tiles left to appear, and when the next one may
    this.boost = 0; // extra attack points per combo or chain, for campaign rivals
    this.rng = new Rng(seed);
    this.garbageRng = new Rng(seed ^ 0x5bd1e995);
    this.powerRng = new Rng(seed ^ 0x3c6ef372);
    this.powerIn = 1; // new rows until the next power-up block
    this.held = null; // index into POWERS
    this.launch = null; // set for one tick when a power-up is aimed at the rival
    this.hits = []; // rival power-ups on their way: { kind, at }
    this.freeze = 0; this.surge = 0; this.gray = 0; // ticks left
    this.ball = null; // pinball: { x, y, vx, vy, t, left, fade }
    this.nextVine = 1;
    this.ability = null; // the character's own trick, see ABILITY_* in config.js
    this.charge = 0; this.rest = 0; // how full its meter is, and ticks until it may be full again
    this.cast = null; // set for one tick when it fires at the rival
    this.struck = null; // the rival's, on its way: { name, at }
    this.nap = 0; this.roll = 0; this.shift = 0; this.roar = 0; // ticks left of each
    this.tricked = false; // the next power-up used here works for the rival instead
    this.fooled = null; // set for one tick when it does
    this.recall = 0; // uses left in the next power-up, 0 for the ordinary one
    this.push = 0; // rows earned by the chain in progress
    this.pushOut = 0; // set for one tick when a shove is sent
    this.shoves = []; // shoves on their way: { rows, at }
    this.pushing = 0; // rows still to be forced up
    this.lowRows = C.LOW_ROWS;
    this.training = false; // tutorial: the stack rises only when told to
    this.grid = Array.from({ length: H }, () => Array(COLS).fill(null));
    this.pieces = [];
    this.incoming = []; // { w, h, at }
    this.cursor = { x: 3, y: 3, vertical: false };
    this.tick = 0;
    this.riseAcc = 0;
    this.rowsRisen = 0;
    this.topTimer = 0;
    this.chain = 0;
    this.points = 0;
    this.busy = false;
    this.stop = 0; // stop time left
    this.raising = false;
    this.danger = false;
    this.frozen = false; // countdown
    this.T = C.TIMINGS[C.RULES.timing];
    this.dead = false;
    this.prevBits = 0;
    this.repeat = 0;
    this.nextId = 1;
    this.stats = { score: 0, cleared: 0, bestChain: 0, bestCombo: 0, sent: 0, used: 0, peril: false };
    this.events = []; // what happened this tick, for renderers and logs only
    for (let y = 0; y < C.START_ROWS; y++)
      for (let x = 0; x < COLS; x++) this.grid[y][x] = this.block(this.pickColor(x, y));
    this.nextRow = this.makeRow();
  }

  setMods(mods) {
    Object.assign(this.mods, mods);
    this.wards = this.mods.ward;
    if (this.mods.luck > 1) this.held = this.powerRng.int(C.COMMON_POWERS);
  }

  block(c, ch = 0) { return { c, s: IDLE, t: 0, ch, dx: 0, dy: 0 }; }

  colorAt(x, y) {
    const cell = x >= 0 && x < COLS && y >= 0 && y < H ? this.grid[y][x] : null;
    return cell && !cell.g ? cell.c : -1;
  }

  // Random color that does not complete a line with the blocks already around (x, y).
  pickColor(x, y) {
    const at = (dx, dy) => this.colorAt(x + dx, y + dy);
    const ok = [];
    for (let c = 0; c < C.COLORS.length; c++) {
      let bad = false;
      for (const [ax, ay] of [[1, 0], [0, 1]]) {
        let run = 1;
        for (let i = 1; at(ax * i, ay * i) === c; i++) run++;
        for (let i = 1; at(-ax * i, -ay * i) === c; i++) run++;
        if (run >= C.MATCH_MIN) bad = true;
      }
      if (!bad) ok.push(c);
    }
    return ok.length ? ok[this.rng.int(ok.length)] : this.rng.int(C.COLORS.length);
  }

  makeRow() {
    const row = [], { powerRng: pr } = this;
    for (let x = 0; x < COLS; x++) {
      const ok = [];
      // No ready-made pairs, and few one-swap matches: lines have to be built.
      const spread = this.rng.int(10) < 6;
      for (let c = 0; c < C.COLORS.length; c++) {
        const pair = row[x - 1] === c || this.colorAt(x, 0) === c;
        if (!pair && !(spread && row[x - 2] === c)) ok.push(c);
      }
      row.push(ok[this.rng.int(ok.length)]);
    }
    if (--this.powerIn <= 0) {
      const [lo, hi] = [C.POWER_ROWS, [1, 3], [1, 2]][this.mods.luck];
      this.powerIn = lo + pr.int(hi - lo + 1);
      let kind = pr.int(C.COMMON_POWERS);
      if (this.petrify > 0 && this.tick >= this.petrifyAt) { kind = C.POWERS.indexOf('petrify'); this.petrify--; this.petrifyAt = this.tick + C.PETRIFY_GAP; }
      row[pr.int(COLS)] = C.POWER_BASE + kind;
    }
    return row;
  }

  get level() {
    return Math.min(C.RISE_PERIODS.length - 1, this.baseLevel + (this.lives ? 0 : Math.floor(this.tick / C.LEVEL_TICKS)));
  }

  receive(w, h) {
    if (this.wards > 0) { this.wards--; this.events.push({ type: 'perk', id: 'ward' }); return; }
    this.incoming.push({
      w: Math.min(w, C.GARBAGE_MAX_W), h: Math.min(h, C.GARBAGE_MAX_H),
      at: this.tick + C.GARBAGE_DELAY_TICKS,
    });
  }

  // Advance one tick. Returns an attack { w, h } when a combo/chain finishes, else null.
  step(bits) {
    this.events = [];
    if (this.dead) return null;
    this.tick++; this.waited++;
    this.launch = null; this.pushOut = 0; this.cast = null; this.fooled = null;
    this.takeAbility();
    this.takeHits();
    this.input(bits & C.BTN_MASK);
    if (this.gray > 0) this.gray--;
    if (this.ball) this.moveBall();
    this.timers();
    this.gravity();
    this.matches();
    const attack = this.finishChain();
    this.charging();
    this.busy = this.isBusy();
    this.danger = this.grid.slice(ROWS - C.DANGER_ROWS).some((r) => r.some((k) => k && k.s === IDLE));
    this.rise(!!(bits & BTN.RAISE) && !this.nap);
    this.dropIncoming();
    this.checkTopOut();
    return attack;
  }

  // Countdown: only the selector responds.
  stepFrozen(bits) {
    this.events = [];
    this.frozen = true;
    this.input(bits & C.BTN_MASK & ~BTN.SWAP & ~BTN.POWER & ~BTN.SPECIAL);
  }

  // ---- input -------------------------------------------------------------
  input(bits) {
    if (this.nap > 0) { this.nap--; this.prevBits = bits; this.repeat = 0; if (!this.nap) this.events.push({ type: 'wake' }); return; }
    if (this.roll > 0) { this.roll--; bits = flip(bits); }
    const pressed = bits & ~this.prevBits;
    const DIRS = BTN.LEFT | BTN.RIGHT | BTN.UP | BTN.DOWN;
    let move = pressed & DIRS;
    if ((bits & DIRS) && (bits & DIRS) === (this.prevBits & DIRS)) {
      if (++this.repeat >= C.DAS_DELAY) { move = bits & DIRS; this.repeat -= C.DAS_REPEAT; }
    } else this.repeat = 0;
    this.prevBits = bits;

    const cur = this.cursor;
    const { x: ox, y: oy } = cur, stuck = this.freeze > 0 || this.roar > 0;
    if (this.freeze > 0) this.freeze--;
    if (this.roar > 0) this.roar--;
    if (stuck) move = 0;
    if (pressed & BTN.ROTATE && !stuck) { cur.vertical = !cur.vertical; this.events.push({ type: 'rotate' }); }
    if (move & BTN.LEFT) cur.x--;
    if (move & BTN.RIGHT) cur.x++;
    if (move & BTN.DOWN) cur.y--;
    if (move & BTN.UP) cur.y++;
    this.clampCursor();
    if (move && (cur.x !== ox || cur.y !== oy)) this.events.push({ type: 'move' });
    if (pressed & BTN.SWAP) this.swap();
    if (pressed & BTN.POWER) this.usePower();
    if (pressed & BTN.SPECIAL) this.useAbility();
  }

  clampCursor() {
    const cur = this.cursor;
    cur.x = Math.max(0, Math.min(COLS - (cur.vertical ? 1 : 2), cur.x));
    cur.y = Math.max(0, Math.min(ROWS - (cur.vertical ? 2 : 1), cur.y));
  }

  swap() {
    const { x, y, vertical } = this.cursor;
    const x2 = vertical ? x : x + 1, y2 = vertical ? y + 1 : y;
    const a = this.grid[y][x], b = this.grid[y2][x2];
    if (a?.v || b?.v) { this.events.push({ type: 'stuck', y: a?.v ? y : y2 }); return; }
    const free = (k) => !k || (!k.g && k.s === IDLE);
    if (!free(a) || !free(b) || (!a && !b)) return;
    if (a?.goo || b?.goo) { // stuck in goo: the first try only pulls them free
      for (const [k, cx, cy] of [[a, x, y], [b, x2, y2]]) if (k?.goo) { k.goo = false; this.events.push({ type: 'unstick', x: cx, y: cy }); }
      return;
    }
    if (a?.rock || b?.rock) { // petrified: the first try only cracks the stone off
      for (const [k, cx, cy] of [[a, x, y], [b, x2, y2]]) if (k?.rock) { k.rock = false; this.events.push({ type: 'chip', x: cx, y: cy }); }
      return;
    }
    if (vertical && (!a || !b)) return; // a block lifted into empty space would only fall back
    const dx = x2 - x, dy = y2 - y;
    this.grid[y][x] = b;
    this.grid[y2][x2] = a;
    if (a) { a.s = SWAP; a.t = C.SWAP_TICKS; a.dx = dx; a.dy = dy; }
    if (b) { b.s = SWAP; b.t = C.SWAP_TICKS; b.dx = -dx; b.dy = -dy; }
    this.events.push({ type: 'swap' });
  }

  // ---- power-ups ---------------------------------------------------------
  usePower() {
    if (this.held === null) return;
    const kind = this.held, name = C.POWERS[kind];
    if (this.tricked) { this.tricked = false; this.fooled = kind; this.events.push({ type: 'tricked', kind }); } // it is the rival's now
    else if (name === 'bomb') { if (!this.bomb()) return; } // nothing to blow up yet: keep it
    else if (name === 'pinball') { if (!this.dropBall()) return; } // one at a time
    else { this.launch = kind; this.events.push({ type: 'launch', kind }); }
    this.stats.used++;
    if (this.recall > 0 && --this.recall > 0) { this.events.push({ type: 'recall', left: this.recall }); return; }
    this.rested();
    if (this.mods.encore && this.powerRng.int(100) < this.mods.encore) { this.events.push({ type: 'perk', id: 'encore' }); return; }
    this.held = null; this.feed();
  }
  // Stone Eater: enough broken stone turns into a power-up, once there is room for it.
  feed() {
    if (!this.mods.eater || this.eaten < this.mods.eater || this.held !== null) return;
    this.eaten = 0; this.held = this.powerRng.int(C.COMMON_POWERS); this.events.push({ type: 'perk', id: 'eater' });
  }

  // ---- character abilities ------------------------------------------------
  get ready() { return !!this.ability && this.charge >= C.ABILITY_COST[this.ability] && !this.resting; }
  // Just used, or Never Forget still has uses left: it cannot be topped up to keep one power-up all game.
  get resting() { return this.rest > 0 || this.recall > 0; }
  gain(n) { // one point short of full is as far as it gets while resting
    if (!this.ability || this.ready) return;
    this.charge = Math.min(C.ABILITY_COST[this.ability] - (this.resting ? 1 : 0), this.charge + n);
    if (this.ready) this.events.push({ type: 'ready', name: this.ability });
  }
  rested() { if (this.ability && !this.resting && this.charge === C.ABILITY_COST[this.ability] - 1) this.gain(1); }
  charging() {
    if (this.rest > 0 && --this.rest === 0) this.rested();
    if (this.tick % C.ABILITY_DRIP_TICKS === 0) this.gain(1);
  }
  useAbility() {
    if (!this.ready) return;
    this.charge = 0; this.rest = C.ABILITY_REST_TICKS;
    if (this.ability === 'forget') this.recall = C.FORGET_USES; else this.cast = this.ability;
    this.events.push({ type: 'ability', name: this.ability });
  }
  strikeWith(name) { this.struck = { name, at: this.tick + C.ABILITY_FLIGHT_TICKS }; }
  takeAbility() {
    if (this.shift > 0) { if (this.shift % C.SHIFT_EVERY === 0) { this.shuffle(); this.events.push({ type: 'shift' }); } this.shift--; }
    if (!this.struck || this.tick < this.struck.at) return;
    const { name } = this.struck; this.struck = null;
    if (name === 'nap') { this.nap = C.NAP_TICKS; this.raising = false; }
    if (name === 'sticky') this.splat();
    if (name === 'tricky') this.tricked = true;
    if (name === 'flap') this.scramble(C.FLAP_TICKS, true);
    if (name === 'chameleon') this.shift = C.SHIFT_TICKS;
    if (name === 'roll') this.roll = C.ROLL_TICKS;
    if (name === 'roar') this.roar = C.ROAR_TICKS;
    this.events.push({ type: 'struck', name });
  }
  splat() {
    const spots = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { const k = this.grid[y][x]; if (k && !k.g && !k.v && !k.goo && k.s !== CLEAR) spots.push([x, y, k]); }
    for (let n = 0; n < C.GOO_TILES && spots.length; n++) { const [[x, y, k]] = spots.splice(this.powerRng.int(spots.length), 1); k.goo = true; this.events.push({ type: 'goo', x, y }); }
  }

  // A rival's power-up takes effect after its flight.
  hitWith(kind) { this.hits.push({ kind, at: this.tick + C.POWER_FLIGHT_TICKS }); }
  shove(rows) { this.shoves.push({ rows, at: this.tick + C.PUSH_DELAY_TICKS }); }
  takeHits() {
    while (this.shoves.length && this.tick >= this.shoves[0].at) {
      const { rows } = this.shoves.shift();
      this.pushing = Math.min(C.PUSH_MAX + 1, this.pushing + rows);
      this.events.push({ type: 'shoved', rows });
    }
    while (this.hits.length && this.tick >= this.hits[0].at) {
      const { kind } = this.hits[0], name = C.POWERS[kind];
      if (name === 'vine' && !this.growVine()) break; // no resting row to grab yet: wait for one
      this.hits.shift();
      if (name === 'freeze') this.freeze = C.FREEZE_TICKS;
      if (name === 'surge') { this.surge = C.SURGE_TICKS; this.stop = 0; }
      if (name === 'scramble') this.scramble();
      if (name === 'petrify') for (const row of this.grid) for (const k of row) if (k && !k.g && k.s !== CLEAR) k.rock = true;
      if (name === 'colorblind') this.gray = C.COLORBLIND_TICKS;
      this.events.push({ type: 'hit', kind });
    }
  }

  // Tie up a whole row: a full one if there is any, away from other vines and off the floor if possible.
  growVine() {
    let best = [], top = 0;
    for (let y = 0; y < ROWS; y++) {
      if (this.grid[y].some((k) => k?.v)) continue;
      const n = this.grid[y].filter((k) => k && !k.g && k.s === IDLE).length;
      const near = [y - 1, y + 1].some((r) => r >= 0 && this.grid[r].some((k) => k?.v));
      const score = n && n * 10 + (y ? 3 : 0) + (near ? 0 : 5);
      if (score > top) { top = score; best = []; }
      if (score && score === top) best.push(y);
    }
    if (!best.length) return false;
    const y = best[this.powerRng.int(best.length)], id = this.nextVine++;
    for (const k of this.grid[y]) if (k && !k.g && k.s === IDLE) k.v = id;
    return true;
  }

  // wind: blown about by Tango rather than spun by the power-up. Only the look differs.
  scramble(ticks = C.SCRAMBLE_TICKS, wind = false) {
    for (const [, , k] of this.shuffle()) { k.s = SWAP; k.t = ticks; k.dx = k.dy = 0; k.mix = ticks; k.wind = wind; }
  }
  // Shuffle the colors of every resting block. Like the rows that rise, the result has no lines and hardly any pairs:
  // a plain shuffle leaves so many easy matches that it helps more than it hurts.
  shuffle() {
    const spots = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const k = this.grid[y][x];
      if (k && !k.g && !k.v && k.s === IDLE && k.c < C.POWER_BASE) spots.push([x, y, k]);
    }
    const trade = (a, b) => { const c = a[2].c; a[2].c = b[2].c; b[2].c = c; };
    for (let i = spots.length - 1; i > 0; i--) trade(spots[i], spots[this.powerRng.int(i + 1)]);
    const same = ([x, y, k], dx, dy) => this.colorAt(x + dx, y + dy) === k.c;
    const inLine = (s) => [[1, 0], [0, 1]].some(([ax, ay]) => {
      let run = 1;
      for (let i = 1; same(s, ax * i, ay * i); i++) run++;
      for (let i = 1; same(s, -ax * i, -ay * i); i++) run++;
      return run >= C.MATCH_MIN;
    });
    const near = (s) => { let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) n += (same(s, dx, dy) ? 2 : 0) + (same(s, dx * 2, dy * 2) ? 1 : 0); return n; };
    if (spots.length > 1) for (let i = 0; i < spots.length * 8; i++) { // keep the trades that pull a color apart
      const a = spots[i % spots.length], b = spots[this.powerRng.int(spots.length)], was = near(a) + near(b);
      if (a[2].c === b[2].c || !was) continue;
      trade(a, b); if (near(a) + near(b) > was) trade(a, b);
    }
    for (let pass = 0; pass < 30; pass++) {
      const bad = spots.filter(inLine);
      if (!bad.length) break;
      for (const s of bad) trade(s, spots[this.powerRng.int(spots.length)]);
    }
    return spots;
  }

  // Blow up the fullest area (3 x 3 without perks), highest first. Stone caught in the blast breaks as usual.
  bomb() {
    let best = null, top = 0;
    const { bombW: w, bombH: h } = this.mods;
    const ready = (k) => k && !k.v && k.s === IDLE; // vines shrug off the blast
    for (let y = h; y < ROWS - h; y++) for (let x = w; x < COLS - w; x++) {
      let n = 0;
      for (let dy = -h; dy <= h; dy++) for (let dx = -w; dx <= w; dx++) if (ready(this.grid[y + dy][x + dx])) n++;
      const score = n && n * 4 + y;
      if (score > top) { top = score; best = { x, y }; }
    }
    if (!best) return false;
    const stone = [];
    for (let y = best.y - h; y <= best.y + h; y++) for (let x = best.x - w; x <= best.x + w; x++) {
      const k = this.grid[y][x];
      if (!ready(k)) continue;
      if (k.g) { if (!stone.includes(k)) stone.push(k); continue; }
      k.s = CLEAR; k.t = C.BOMB_FUSE_TICKS; k.p = 0; k.i = 0; k.link = 1; k.bomb = true;
    }
    if (stone.length) this.breakStone(stone);
    this.events.push({ type: 'bomb', ...best, w, h });
    return true;
  }

  dropBall() {
    if (this.ball) return false;
    const U = C.BALL_UNIT, side = this.powerRng.int(2) ? 1 : -1;
    this.ball = { x: (1 + this.powerRng.int(COLS - 2)) * U + U / 2, y: ROWS * U, vx: side * (90 + this.powerRng.int(60)), vy: -220, t: this.mods.ballTicks, left: this.mods.ballBlocks, fade: 0 };
    this.events.push({ type: 'ball' });
    return true;
  }

  // Falls, and springs off whatever it lands on. Every resting block it touches breaks.
  moveBall() {
    const b = this.ball, U = C.BALL_UNIT, R = C.BALL_RADIUS, pr = this.powerRng;
    if (b.fade && --b.fade === 0) { this.ball = null; return; }
    const at = (x, y) => { const k = this.grid[Math.floor(y / U)]?.[Math.floor(x / U)]; return k && k.s === IDLE ? k : null; };
    b.vy = Math.max(-440, b.vy - 22);
    let nx = b.x + b.vx;
    if (nx < R || nx > COLS * U - R) { b.vx = -b.vx; nx = b.x; this.events.push({ type: 'ping' }); }
    else { const k = at(nx + Math.sign(b.vx) * R, b.y); if (k) { this.smash(k); b.vx = -b.vx; nx = b.x; } }
    b.x = nx;
    let ny = b.y + b.vy;
    const edge = ny + Math.sign(b.vy) * R, k = at(b.x, edge) || at(b.x - R * 0.6, edge) || at(b.x + R * 0.6, edge);
    if (k || ny < R) {
      if (k) this.smash(k); else this.events.push({ type: 'ping' });
      if (b.vy < 0) { b.vy = 290 + pr.int(90); b.vx = (pr.int(10) < 3 ? -1 : 1) * Math.sign(b.vx) * (90 + pr.int(90)); } else b.vy = -Math.floor(b.vy / 2);
      ny = b.y;
    }
    b.y = ny;
    if (at(b.x, b.y)) { b.y += 300; b.vy = Math.max(b.vy, 200); } // the stack rose into it: pushed back out
    if (b.t > 0) b.t--;
    if (!b.fade && (b.t === 0 || b.left === 0)) { b.fade = C.PINBALL_FADE; this.events.push({ type: 'ballend' }); }
  }
  smash(k) {
    const b = this.ball;
    this.events.push({ type: 'ping', hit: true });
    if (b.fade || b.t === 0 || b.left === 0 || k.v) return; // vines hold, and a fading ball only bounces
    b.left--;
    if (k.g) return this.breakStone([k]);
    if (k.c >= C.POWER_BASE && this.held === null) { // knocks a power-up loose for you
      this.held = k.c - C.POWER_BASE;
      for (let y = 0; y < H; y++) { const x = this.grid[y].indexOf(k); if (x >= 0) this.events.push({ type: 'collect', x, y, kind: this.held, kept: true }); }
    }
    k.s = CLEAR; k.t = 16; k.p = 10; k.i = 0; k.link = 1; k.bomb = true;
  }

  // ---- simulation --------------------------------------------------------
  timers() {
    for (let y = 0; y < H; y++) for (let x = 0; x < COLS; x++) {
      const k = this.grid[y][x];
      if (!k || k.g || (k.s !== SWAP && k.s !== CLEAR)) continue;
      k.t--;
      if (k.s === CLEAR && k.t === k.p) this.events.push({ type: 'pop', x, y, c: k.c, i: k.i, chain: k.link, bomb: !!k.bomb });
      if (k.t > 0) continue;
      if (k.s === SWAP) { k.s = IDLE; k.dx = k.dy = 0; k.mix = 0; continue; }
      this.grid[y][x] = null;
      // Everything resting on a cleared block can continue the chain when it lands.
      for (let yy = y + 1; yy < H; yy++) {
        const up = this.grid[yy][x];
        if (!up || up.g) break;
        if (up.s !== CLEAR) up.ch = 1;
      }
    }
    for (const p of [...this.pieces]) {
      if (p.s !== CLEAR) continue;
      p.t--;
      p.at.forEach((at, i) => { if (at === p.t) this.events.push({ type: 'reveal', x: p.x + i, y: p.y, i: p.order + i }); });
      if (p.t > 0) continue;
      // Cracked garbage: its bottom row turns into ordinary blocks.
      const y = p.y;
      for (let x = p.x; x < p.x + p.w; x++) this.grid[y][x] = null;
      for (let x = p.x; x < p.x + p.w; x++) this.grid[y][x] = this.block(p.colors[x - p.x], 1);
      p.y++; p.h--; p.s = IDLE;
      if (p.h === 0) this.pieces.splice(this.pieces.indexOf(p), 1);
    }
  }

  gravity() {
    const empty = (x, y) => y >= 0 && !this.grid[y][x];
    const falling = (x, y) => y >= 0 && this.grid[y][x] && (this.grid[y][x].s === FALL || this.grid[y][x].s === HOVER);
    // Bottom to top, so a whole column moves together.
    for (let y = 0; y < H; y++) for (let x = 0; x < COLS; x++) {
      const k = this.grid[y][x];
      if (!k || k.s === SWAP || k.s === CLEAR) continue;
      if (k.g && (k.x !== x || k.y !== y)) continue; // handle each piece once
      if ((k.s === FALL || k.s === HOVER) && k.t > 0 && --k.t > 0) continue;
      if (k.v) { // a tied row falls together, once nothing holds up any part of it
        const row = [];
        for (let i = x; i < COLS; i++) if (this.grid[y][i]?.v === k.v) row.push(i);
        if (this.grid[y].findIndex((q) => q?.v === k.v) !== x) continue; // once per row
        for (const i of row) this.grid[y][i].t = 0;
        if (row.every((i) => empty(i, y - 1))) for (const i of row) {
          const q = this.grid[y][i]; this.grid[y][i] = null; this.grid[y - 1][i] = q; q.s = FALL; q.t = C.FALL_TICKS;
        } else if (k.s === FALL && !row.some((i) => falling(i, y - 1))) for (const i of row) {
          const q = this.grid[y][i]; q.s = IDLE; this.events.push({ type: 'land', k: q, x: i, y, w: 1, h: 1, garbage: false });
        }
        continue;
      }
      const w = k.g ? k.w : 1;
      let clear = true, onFalling = false;
      for (let i = x; i < x + w; i++) {
        if (!empty(i, y - 1)) clear = false;
        if (falling(i, y - 1)) onFalling = true;
      }
      if (!k.g && k.s === IDLE && this.T.hover) { // lost its support: hang for a moment first
        const below = y > 0 ? this.grid[y - 1][x] : null;
        if (clear || (below && below.s === HOVER)) { k.s = HOVER; k.t = below ? below.t : this.T.hover; continue; }
      }
      if (clear) {
        if (k.g) {
          for (let r = y; r < y + k.h; r++) for (let i = x; i < x + w; i++) {
            this.grid[r][i] = null; this.grid[r - 1][i] = k;
          }
          k.y--;
        } else { this.grid[y][x] = null; this.grid[y - 1][x] = k; }
        k.s = FALL;
        k.t = k.g ? C.GARBAGE_FALL_TICKS : C.FALL_TICKS;
      } else if ((k.s === FALL || k.s === HOVER) && !onFalling) {
        k.s = IDLE;
        this.events.push({ type: 'land', k, x, y, w, h: k.h || 1, garbage: !!k.g });
      }
    }
  }

  matches() {
    const hit = new Set();
    const color = (x, y) => {
      const k = this.grid[y][x];
      return k && !k.g && !k.v && k.s === IDLE && k.c < C.POWER_BASE ? k.c : -1;
    };
    const scan = (len, lines, cell) => {
      for (let l = 0; l < lines; l++) {
        let start = 0;
        for (let i = 1; i <= len; i++) {
          const [sx, sy] = cell(l, start);
          const c = color(sx, sy);
          if (i < len && c >= 0 && color(...cell(l, i)) === c) continue;
          if (c >= 0 && i - start >= C.MATCH_MIN)
            for (let j = start; j < i; j++) { const [x, y] = cell(l, j); hit.add(y * COLS + x); }
          start = i;
        }
      }
    };
    scan(COLS, ROWS, (l, i) => [i, l]);
    scan(ROWS, COLS, (l, i) => [l, i]);

    if (hit.size) {
      let chained = false, sx = 0, sy = 0;
      const cells = [], touched = [], grabbed = [], cut = new Set(), T = this.T;
      // Pop order: top left to bottom right, one at a time.
      const order = [...hit].sort((a, b) => Math.floor(b / COLS) - Math.floor(a / COLS) || a - b);
      for (const id of order) if (this.grid[Math.floor(id / COLS)][id % COLS].ch) chained = true;
      const link = chained && this.chain > 0;
      this.chain = link ? this.chain + 1 : Math.max(1, this.chain);
      for (const id of order) {
        const x = id % COLS, y = (id - x) / COLS, k = this.grid[y][x];
        k.s = CLEAR; k.i = cells.length; k.link = this.chain;
        k.p = (hit.size - k.i) * T.pop;
        k.t = T.flash + T.face + hit.size * T.pop;
        cells.push({ x, y, c: k.c }); sx += x; sy += y;
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          const n = nx >= 0 && nx < COLS && ny >= 0 ? this.grid[ny][nx] : null;
          if (n && n.g && n.s === IDLE && !touched.includes(n)) touched.push(n);
          if (n?.v) cut.add(n.v);
          else if (n && !n.g && n.s === IDLE && n.c >= C.POWER_BASE) {
            n.s = CLEAR; n.link = this.chain; n.i = hit.size - 1; n.p = T.pop; n.t = T.flash + T.face + hit.size * T.pop; // pops with the last block
            grabbed.push({ x: nx, y: ny, kind: n.c - C.POWER_BASE });
          }
        }
      }
      if (cut.size) this.grid.forEach((r, y) => r.forEach((k, x) => { // the match cuts the row free
        if (cut.has(k?.v)) { this.events.push({ type: 'free', x, y, v: k.v }); k.v = 0; }
      }));
      if (touched.length) this.breakStone(touched);
      for (const p of grabbed) { // only one can be held; extras break and are lost
        const kept = this.held === null;
        if (kept) this.held = p.kind;
        this.events.push({ type: 'collect', ...p, kept });
      }
      const hold = Math.max(C.comboStop(hit.size), link ? C.chainStop(this.chain) : 0) * (this.danger ? C.DANGER_STOP : 1);
      this.stop = Math.max(this.stop, hold);
      const rows = C.comboPush(hit.size) + (link ? C.chainPush(this.chain) : 0);
      this.push = Math.min(C.PUSH_MAX, this.push + rows);
      if (cells.some((k) => k.c === this.mods.bond)) { this.bonded++; if (this.bonded % this.mods.bondEvery === 0) { this.extra += C.BOND_STONE; this.events.push({ type: 'perk', id: 'bond' }); } }
      this.points += C.comboPoints(hit.size) + (link ? C.CHAIN_POINTS : 0);
      const score = Math.round(C.matchScore(hit.size, link ? this.chain + this.mods.links : 1) * this.mods.score / 100);
      this.stats.score += score;
      this.gain(C.abilityCharge(hit.size, link ? this.chain : 1));
      this.stats.cleared += hit.size;
      this.stats.bestCombo = Math.max(this.stats.bestCombo, hit.size);
      this.stats.bestChain = Math.max(this.stats.bestChain, this.chain);
      this.events.push({
        type: 'clear', cells, rows, score, size: hit.size, chain: link ? this.chain : 1,
        x: sx / hit.size, y: sy / hit.size,
      });
    }
    // Blocks that came to rest without matching no longer extend the chain.
    for (const row of this.grid) for (const k of row) if (k && !k.g && k.s === IDLE) k.ch = 0;
  }

  // A match beside stone breaks every stone block connected to it, edge to edge. Each one
  // turns its bottom row into ordinary blocks, revealed one at a time from the bottom up.
  breakStone(group) {
    for (const p of group) { // the list grows while we walk it: a flood fill
      for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++)
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          const n = nx >= 0 && nx < COLS && ny >= 0 && ny < H ? this.grid[ny][nx] : null;
          if (n && n.g && n.s === IDLE && !group.includes(n)) group.push(n);
        }
    }
    group.sort((a, b) => a.y - b.y || a.x - b.x);
    const T = this.T, total = group.reduce((n, p) => n + p.w, 0);
    const gap = Math.min(T.stonePop, Math.floor(T.stoneMax / total));
    let i = 0;
    for (const p of group) {
      p.s = CLEAR; p.t = T.flash + T.face + total * gap; p.open = T.face + total * gap; p.order = i;
      p.colors = []; p.at = [];
      for (let x = 0; x < p.w; x++, i++) {
        const c = p.colors, bad = x > 1 && c[x - 1] === c[x - 2] ? c[x - 1] : -1;
        let pick = this.rng.int(C.COLORS.length - (bad < 0 ? 0 : 1));
        if (bad >= 0 && pick >= bad) pick++;
        c.push(pick);
        p.at.push((total - i) * gap);
      }
    }
    this.eaten += group.reduce((n, p) => n + p.w * p.h, 0); this.feed();
    this.events.push({ type: 'break', count: group.length });
  }

  isBusy() {
    for (const row of this.grid) for (const k of row) if (k && (k.s === FALL || k.s === CLEAR || k.s === HOVER)) return true;
    return false;
  }

  // Attack points for the chain that just ended, perks included.
  power() {
    const { heavy, stand, patience, double } = this.mods;
    let n = this.points && this.points + this.boost + heavy + (this.danger ? stand : 0);
    if (patience && this.chain > 1) {
      const saved = Math.min(C.PATIENCE_MAX, Math.floor(this.waited / patience)); this.waited = 0;
      if (saved) { n += saved; this.events.push({ type: 'perk', id: 'patience', n: saved }); }
    }
    return (n + this.extra) * (double ? 2 : 1);
  }

  finishChain() {
    if (!this.chain) return null;
    for (const row of this.grid) for (const k of row) if (k && (k.s === CLEAR || k.ch)) return null;
    const attack = shapeGarbage(this.power());
    this.chain = 0; this.points = 0; this.extra = 0;
    if (this.push) { this.pushOut = this.push; this.push = 0; this.events.push({ type: 'push', rows: this.pushOut }); }
    if (attack) { this.stats.sent += attack.w * attack.h; this.events.push({ type: 'attack', ...attack }); }
    return attack;
  }

  rise(manual) {
    const surge = this.surge > 0, forced = this.pushing > 0;
    if (surge) { this.surge--; this.stop = 0; } // stop time cannot hold a surge back
    if (this.busy && (!(surge || forced) || this.grid[ROWS - 1].some(Boolean) || this.grid[H - 1].some(Boolean))) return;
    if (this.training && !manual && !this.raising && !forced && !surge) return;
    if (manual) { this.raising = true; this.stop = 0; }
    if (this.stop > 0 && !forced) { this.stop--; return; }
    if (this.grid[ROWS - 1].some(Boolean)) {
      this.raising = false;
      this.stats.peril = true;
      if (!this.nap && ++this.topTimer > C.TOP_GRACE_TICKS) this.die();
      return;
    }
    this.topTimer = 0;
    const low = this.lowRows > 0 && !this.grid[this.lowRows - 1].some(Boolean);
    this.riseAcc += forced ? Math.ceil(C.RISE_UNITS / C.PUSH_ROW_TICKS) : low ? C.RISE_UNITS / C.LOW_ROW_TICKS : Math.floor(this.mods.rise / 100 * C.RISE_UNITS / (surge ? Math.min(C.SURGE_ROW_TICKS, C.RISE_PERIODS[this.level] / C.SURGE_SPEED) : C.RISE_PERIODS[this.level])) + (this.raising ? C.RAISE_STEP : 0);
    if (this.riseAcc < C.RISE_UNITS) return;
    this.riseAcc = 0;
    if (forced) this.pushing--;
    if (this.raising) { this.events.push({ type: 'raise' }); this.waited = 0; }
    this.raising = manual;
    this.grid.pop();
    this.grid.unshift(this.nextRow.map((c) => this.block(c)));
    for (const p of this.pieces) p.y++;
    this.rowsRisen++;
    if (this.ball) this.ball.y += C.BALL_UNIT;
    this.cursor.y++;
    this.clampCursor();
    this.nextRow = this.makeRow();
  }

  dropIncoming() {
    const next = this.incoming[0];
    if (!next || this.tick < next.at || this.chain) return;
    for (let y = ROWS; y < H; y++) if (this.grid[y].some(Boolean)) return;
    this.incoming.shift();
    const p = {
      g: this.nextId++, w: next.w, h: next.h, y: ROWS, s: IDLE, t: 0,
      x: this.garbageRng.int(COLS - next.w + 1),
    };
    for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) this.grid[y][x] = p;
    this.pieces.push(p);
    this.busy = true; // it gets one tick to start falling before the top-out check
  }

  // Anything that comes to rest above the visible board loses the match.
  checkTopOut() {
    if (this.busy || this.dead) return;
    for (let y = ROWS; y < H; y++) if (this.grid[y].some(Boolean)) return this.die();
  }

  die() {
    if (this.lives > 1) return this.restart();
    this.lives = 0; this.dead = true; this.events.push({ type: 'dead' });
  }
  // Blitz: a fresh board. Score, stats, speed and the power-up in hand stay.
  restart() {
    this.lives--;
    for (const row of this.grid) row.fill(null);
    Object.assign(this, { pieces: [], incoming: [], shoves: [], hits: [], ball: null, pushing: 0, push: 0, topTimer: 0, riseAcc: 0, chain: 0, points: 0, extra: 0, freeze: 0, surge: 0, gray: 0, raising: false, danger: false, busy: false, stop: 60, cursor: { x: 3, y: 3, vertical: false } });
    for (let y = 0; y < C.START_ROWS; y++) for (let x = 0; x < COLS; x++) this.grid[y][x] = this.block(this.pickColor(x, y));
    this.nextRow = this.makeRow();
    this.events.push({ type: 'overflow', left: this.lives });
  }

  hash(h) {
    const add = (v) => { h = Math.imul(h ^ (v | 0), 16777619); };
    for (const row of this.grid) for (const k of row) {
      if (!k) add(-1);
      else if (k.g) { add(1000 + k.g); add(k.s * 16 + k.t); }
      else { add(k.c + k.s * 32 + k.t * 256 + k.ch * 65536); if (k.v) add(k.v); if (k.rock) add(7); if (k.goo) add(11); }
    }
    for (const v of [this.cursor.x, this.cursor.y, this.cursor.vertical, this.riseAcc, this.topTimer,
      this.stop, this.raising, this.chain, this.points, this.rng.s, this.garbageRng.s, this.incoming.length, this.dead, this.repeat,
      this.held ?? -1, this.freeze, this.surge, this.nextVine, this.push, this.pushing, this.shoves.length, this.hits.length, this.powerRng.s, this.powerIn, this.gray,
      this.charge, this.rest, this.struck?.at ?? -1, this.nap, this.roll, this.shift, this.roar, this.tricked, this.recall]) add(v);
    if (this.ball) for (const v of Object.values(this.ball)) add(v);
    return h;
  }
}

// Rolled over by Snaps: every direction is its opposite.
function flip(bits) {
  const { LEFT, RIGHT, UP, DOWN } = BTN, swap = (a, b) => (bits & a ? b : 0) | (bits & b ? a : 0);
  return (bits & ~(LEFT | RIGHT | UP | DOWN)) | swap(LEFT, RIGHT) | swap(UP, DOWN);
}

// Turn points into one block, never larger than 8 wide by 2 high.
export function shapeGarbage(points) {
  if (points <= 0) return null;
  if (points <= C.GARBAGE_MAX_W) return { w: Math.max(C.GARBAGE_MIN_W, points), h: 1 };
  return { w: Math.min(C.GARBAGE_MAX_W, Math.ceil(points / 2)), h: C.GARBAGE_MAX_H };
}
