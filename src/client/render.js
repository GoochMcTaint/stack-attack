import * as C from '../core/config.js';
import { paintMat } from './mat.js';
import { SWAP, FALL, CLEAR, IDLE } from '../core/board.js';
import { who } from '../shared/roster.js';
import { isShout } from './audio.js';
import { paintBackdrop, pixelSize } from './backdrop.js';
import { Sprites, PALETTE } from './blocks.js';
import { ScoreBars } from './score.js';
import { carve, actor, rnd } from './stage.js';
import { POWER_LOOK, box, oval } from './sprites.js';
import { ABILITIES } from '../shared/abilities.js';
import { pixelButton } from './icons.js';
import { drawAbilities, deathRoll, onCursor, onSlot, drawStrike, meter, gain, gooTile, acting } from './abilities.js';

const { COLS, ROWS } = C, PIXELS = 40; // PIXELS: how many a character is across
export const FONT = '"Stack Pixel","Trebuchet MS",sans-serif';
// The font's strokes are 3/28 of its size, so text is only sharp at sizes in steps of 28/3 screen pixels.
export const textStep = (dpr) => 28 / 3 / dpr;
export const textSize = (size, dpr) => { const q = textStep(dpr), n = Math.max(1, Math.round(size * 1.26 / q)); return (n * q < 13 ? n + 1 : n) * q; };
const SHOWN = 13; // rows in view on a screen of ordinary shape. The board has more: the view follows the stack up.
const ARRIVE = 88; // tutorial: ticks from the selector being thrown to it landing
const SLOW = 2.2, COLLAPSE = 2.7; // the losing stack: seconds it takes to fall, and until the results. Slow on purpose.
export const ENDING = COLLAPSE * 1000;

function star(g, x, y, r, rot, fill) {
  if (r <= 0) return;
  g.beginPath();
  for (let k = 0; k < 8; k++) { const a = rot + k * Math.PI / 4, d = k % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.closePath(); g.fillStyle = fill; g.fill();
}

// Menus are laid out for a Steam Deck's screen and enlarged to fit bigger ones.
export const uiScale = () => Math.max(0.8, Math.min(innerWidth / 853, innerHeight / 533));

// Reads a Match and draws it. It never changes game state.
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.insets = { left: 0, right: 0, top: 0, bottom: 0 }; // screen edges to keep clear
    this.stage = { chars: ['pip', 'jinx'], home: 'pip', wear: [[], []] }; // by slot: left board, right board
    this.powerKey = this.specialKey = null; // names of the buttons to show, for whatever the player is holding
    this.hint = null; // tutorial: { x, y, v } tiles to light up on the player's board
    this.guide = null; // tutorial: { mine, rival } whose selector shows, { you } tag on yours, { from } when it was thrown
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.side = 0; // the local player's board: always drawn on the left
    this.score = new ScoreBars(this);
    new ResizeObserver(() => this.layout()).observe(canvas);
    this.layout();
    this.reset();
  }

  get tally() { return this.score.tally; } // points that landed since last asked, for sound
  setInsets(i) { Object.assign(this.insets, i); this.layout(); }
  setStage(chars, home, wear = [[], []]) { this.stage = { chars, home, wear }; this.layout(); }
  reset() { this.guide = null; this.score.reset(); this.cam = [0, 0]; this.tall = [0, 0]; this.fresh = true; this.fx = [[], []]; this.orbs = []; this.shake = [0, 0]; this.landed = new WeakMap(); this.age = 0; this.shout = [0, 0]; this.flights = []; this.banner = [null, null]; this.bombs = [null, null]; this.slotPop = [0, 0]; this.tug = [0, 0]; this.tugY = [0, 0]; this.vineAge = new Map(); this.trail = [[], []]; this.gale = [0, 0]; this.fired = [0, 0]; this.lit = [0, 0]; this.shifted = [-99, -99]; this.boards = []; this.gains = [[], []]; this.filled = [0, 0]; this.jolt = [0, 0]; this.meters = [null, null]; this.pose = [0, 1].map(() => ({ hit: 0, toss: 0 })); this.ended = 0; }

  // Screen height of the middle of row y (which may be fractional) on board i.
  // Is this board played by someone at this screen? Two people sharing it both get their own hints.
  own(i) { return i === this.side || this.both; }
  keyFor(i, what) { return this.both ? this.both[i][what] : what === 'POWER' ? this.powerKey : this.specialKey; }
  middle(i, y) { return this.wells[i ^ this.side].y + (this.rows - 0.5 - y + this.cam[i]) * this.s; }

  // The view rests at the bottom and slides up just enough to keep air above the stack. Your own selector
  // always wins: go low and the view comes down with you.
  follow(match) {
    match.boards.forEach((b, i) => {
      let top = 0; const rise = b.riseAcc / C.RISE_UNITS;
      for (let y = Math.min(ROWS, b.grid.length) - 1; y >= 0 && !top; y--) if (b.grid[y].some((k) => k && k.s !== FALL)) top = y + 1;
      this.tall[i] = Math.min(1, (top + rise) / ROWS);
      let want = top + rise + 3.6 - this.rows;
      if (this.own(i)) want = Math.min(want, b.cursor.y + rise - 1.2);
      want = Math.max(0, Math.min(ROWS - this.rows, want));
      const d = want - this.cam[i]; this.cam[i] = this.fresh || Math.abs(d) < 0.01 ? want : this.cam[i] + d * (this.calm ? 1 : 0.11);
    });
    this.fresh = false;
  }

  layout() {
    const W = this.canvas.clientWidth || 1, H = this.canvas.clientHeight || 1, i = this.insets;
    const dpr = Math.min(3, devicePixelRatio || 1);
    this.canvas.width = W * dpr; this.canvas.height = H * dpr;
    this.dpr = dpr; this.W = W; this.H = H; document.documentElement.style.setProperty('--px', `${textStep((devicePixelRatio || 1) * uiScale())}px`); document.documentElement.style.setProperty('--dot', `${1 / ((devicePixelRatio || 1) * uiScale())}px`); document.documentElement.style.setProperty('--ui', uiScale());
    const aw = W - i.left - i.right, ah = H - i.top - i.bottom;
    // Boards in the middle, a fighter outside each. k: how much bigger than a Steam Deck this screen is.
    const k = this.k = Math.max(0.6, Math.min(aw / 853, ah / 533)), above = 68 * k, below = 32 * k, mid = 16 * k, unit = 7 / 16; // unit: frame thickness in tiles
    const s = this.s = Math.max(6, Math.floor(Math.min((ah - above - below) / (SHOWN + unit * 2), (aw - mid - 224 * k) / (COLS * 2 + unit * 4)) * dpr) / dpr); // whole device pixels: crisp tiles
    const F = this.F = s * unit; this.rows = Math.min(ROWS, Math.floor((ah - above - below - F * 2) * dpr) / dpr / s);
    const bw = s * COLS, bh = s * this.rows, x0 = i.left + (aw - mid - bw * 2 - F * 2) / 2, y = i.top + above + F + Math.max(0, (ah - above - below - bh - F * 2) / 2), snap = (n) => Math.round(n * dpr) / dpr;
    this.wells = [{ x: snap(x0), y: snap(y) }, { x: snap(x0 + bw + F * 2 + mid), y: snap(y) }];
    this.mid = (this.wells[0].x + bw + this.wells[1].x) / 2; this.side = this.side ?? 0;
    this.wings = [{ x: (i.left + this.wells[0].x - F) / 2, w: this.wells[0].x - F - i.left }, { x: (this.wells[1].x + bw + F + W - i.right) / 2, w: W - i.right - this.wells[1].x - bw - F }]; // the space beside each board
    const clock = 48 * k, top = i.top + 9 * k, tall = 28 * k; this.hud = [{ x: this.wells[0].x - F, y: top, w: this.mid - clock - this.wells[0].x + F, h: tall }, { x: this.mid + clock, y: top, w: this.wells[1].x + bw + F - this.mid - clock, h: tall }];
    this.sprites = new Sprites(s * dpr);
    this.scene = this.paintScene(W, H, dpr);
  }

  paintScene(W, H, dpr) {
    const c = document.createElement('canvas');
    c.width = this.canvas.width; c.height = this.canvas.height;
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    paintBackdrop(g, W, H, who(this.stage.home).theme);
    // Each board lies on its owner's play mat.
    const s = this.s, k = this.k, P = pixelSize(W, H), floor = Math.round((this.wells[0].y + s * this.rows + this.F - 26 * k) / P) * P;
    g.fillStyle = '#120a1e59'; g.fillRect(0, floor - P * 8, W, H); g.fillStyle = who(this.stage.home).theme.ground; g.fillRect(0, floor, W, H - floor); g.fillStyle = '#120a1e88'; g.fillRect(0, floor, W, H - floor); // flagstones to stand on
    for (let y = floor, n = 0; y < H; y += P * 10, n++) for (let x = -(n % 2) * P * 14; x < W; x += P * 28) { g.fillStyle = '#ffffff22'; g.fillRect(x, y, P * 27, P); g.fillStyle = '#00000038'; g.fillRect(x, y + P * 9, P * 28, P); g.fillRect(x + P * 27, y, P, P * 10); }
    this.wells.forEach((w, slot) => {
      const { theme: t } = who(this.stage.chars[slot]), bw = s * COLS, bh = s * this.rows;
      carve(g, w.x, w.y, bw, bh, t.frame, t.well[0], s / 16);
      g.save(); g.beginPath(); g.rect(w.x, w.y, bw, bh); g.clip(); g.translate(w.x, w.y);
      g.imageSmoothingEnabled = false; const mat = paintMat(this.stage.chars[slot], Math.ceil(this.rows * 16)); g.drawImage(mat, 0, 0, bw, mat.height * s / 16);
      g.restore();
    });
    return c;
  }

  label(text, x, y, size, fill = '#fff6dc', align = 'center', stroke = '#12343a') {
    const g = this.g;
    size = textSize(size, this.dpr);
    g.font = `${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = size * 3 / 14; g.lineJoin = 'miter'; g.miterLimit = 2; g.strokeText(text, x, y); }
    g.fillStyle = fill; g.fillText(text, x, y);
  }

  // Turn engine events into short decorative effects. They never pause the game.
  collect(match) {
    this.age++; this.boards = match.boards; this.follow(match); this.score.collect(match);
    if (!this.calm && this.guide?.from + ARRIVE === this.age) this.shake[this.side] = 18;
    match.boards.forEach((b, i) => {
      const born = b.rowsRisen;
      for (const e of b.events) {
        if (['attack', 'launch', 'push'].includes(e.type) || (e.type === 'ability' && e.name !== 'forget')) this.pose[i].toss = 28;
        if (['hit', 'struck', 'shoved', 'tricked'].includes(e.type) || (e.type === 'land' && e.garbage)) this.pose[i].hit = 38;
        if (e.type === 'pop' && !this.calm) this.fx[i].push({ kind: 'pop', x: e.x, y: e.y, c: e.c, born, t: 0, life: 46 });
        if (e.type === 'land') {
          this.landed.set(e.k, this.age);
          if (e.garbage && !this.calm) {
            this.shake[i] = Math.max(this.shake[i], 6 + e.w * e.h);
            for (let x = e.x; x < e.x + e.w; x++) this.fx[i].push({ kind: 'dust', x, y: e.y, born, t: 0, life: 20 });
          }
        }
        if (e.type === 'collect') this.flights.push({ board: i, x: e.x, y: e.y, kind: e.kind, kept: e.kept, t: 0, life: e.kept ? 72 : 46 });
        if (e.type === 'launch' || e.type === 'bomb' || e.type === 'ball' || e.type === 'tricked') this.flights = this.flights.filter((q) => q.board !== i || !q.kept); // used before it even reached the slot
        if (e.type === 'launch') { this.flights.push({ board: i, kind: e.kind, attack: true, t: 0, life: C.POWER_FLIGHT_TICKS }); this.shout[i] = 40; }
        if (e.type === 'hit') { this.banner[i] = { kind: e.kind, t: 0, life: 62 }; this.shake[i] = this.calm ? 0 : 16; }
        if (e.type === 'ready') { this.jolt[i] = 14; this.lit[i] = 50; if (this.own(i)) this.banner[i] = { ability: e.name, text: 'Special ready!', good: true, t: 0, life: 64 }; }
        if (e.type === 'ability') {
          const self = e.name === 'forget', other = 1 - i; this.fired[i] = 60; this.shout[i] = 70;
          if (self) { this.banner[i] = { ability: 'forget', t: 0, life: 80 }; this.banner[other] = { ability: 'forget', text: `Next power-up x${C.FORGET_USES}!`, t: 0, life: 90 }; if (!this.calm) this.shake = [20, 26]; }
          else this.flights.push({ board: i, ability: e.name, t: 0, life: C.ABILITY_FLIGHT_TICKS });
        }
        if (e.type === 'struck') { this.banner[i] = { ability: e.name, t: 0, life: 70 }; this.shake[i] = this.calm ? 0 : e.name === 'roar' ? 40 : 18; if (e.name === 'flap') this.gale[i] = C.FLAP_TICKS; }
        if (e.type === 'tricked') { const gone = POWER_LOOK[e.kind].mine; this.banner[i] = { ability: 'tricky', text: gone ? 'Stolen!' : 'Backfired!', t: 0, life: 70 }; this.shout[1 - i] = 60; this.flights.push({ board: i, kind: e.kind, ...(gone ? { attack: true } : { back: true }), t: 0, life: C.POWER_FLIGHT_TICKS }); }
        if (e.type === 'recall') this.slotPop[i] = 14;
        if (e.type === 'shift') this.shifted[i] = this.age;
        if (e.type === 'goo' || e.type === 'unstick') this.fx[i].push({ kind: 'goo', x: e.x, y: e.y, born, t: 0, life: 26 });
        if (e.type === 'ball') { this.banner[i] = { kind: C.POWERS.indexOf('pinball'), t: 0, life: 40 }; this.shout[i] = 40; }
        if (e.type === 'ping' && e.hit && !this.calm) this.shake[i] = Math.max(this.shake[i], 5);
        if (e.type === 'stuck') { this.tug[i] = 16; this.tugY[i] = e.y; }
        if (e.type === 'chip') this.fx[i].push({ kind: 'chip', x: e.x, y: e.y, born, t: 0, life: 26 });
        if (e.type === 'free') this.fx[i].push({ kind: 'snip', x: e.x, y: e.y, born, t: 0, life: 40 });
        if (e.type === 'bomb') { this.bombs[i] = { x: e.x, y: e.y, w: e.w, h: e.h, born, t: 0 }; this.shout[i] = 40; }
        if (e.type === 'perk') { this.fx[i].push({ kind: 'card', text: { ward: 'Blocked', encore: 'Encore', eater: 'Stone Eater', bond: 'Bond', patience: `Patience +${e.n}` }[e.id], wide: true, color: '#7a3fd0', x: 3.5, y: 13, born, t: 0, life: 75 }); this.shout[i] = 50; }
        if (e.type === 'faster') this.fx[i].push({ kind: 'card', text: 'Speed up!', wide: true, color: '#d8481f', x: 3.5, y: 10, born, t: 0, life: 90 });
        if (e.type === 'overflow') { this.fx[i].push({ kind: 'card', text: Number.isFinite(e.left) ? (e.left === 1 ? 'Last life!' : `${e.left} lives left`) : 'Overflow!', wide: true, color: '#b3202a', x: 3.5, y: 8, born, t: 0, life: 110 }); this.shake[i] = this.calm ? 0 : 24; }
        if (e.type === 'push') this.orbs.push({ from: i, ...(this.lastClear?.[i] || { x: 4, y: 6 }), size: 10 + e.rows * 8, rows: e.rows, t: 0 });
        if (e.type === 'shoved') { // the ground heaves
          this.banner[i] = { shove: e.rows, t: 0, life: 46 }; this.shake[i] = this.calm ? 0 : 18 + e.rows * 6;
          if (!this.calm) for (let k = 0; k < 16; k++) this.fx[i].push({ kind: 'dust', x: k / 2 - 0.25, y: 0.6 + (k % 3) * 0.5, born, t: -(k % 4) * 3, life: 26 });
        }
        if (e.type === 'attack') this.orbs.push({ from: i, ...(this.lastClear?.[i] || { x: 4, y: 6 }), size: e.w * e.h, t: 0 });
        if (e.type !== 'clear') continue;
        if (b.ability && b.charge) this.gains[i].push({ x: e.x, y: e.y, n: Math.min(14, 2 + e.size + e.chain * 2), born, t: 0 });
        if (isShout(e)) this.shout[i] = 70;
        (this.lastClear ||= [])[i] = { x: e.x, y: e.y };
        // Big words over the match: combo size, then chain length.
        const words = [...(e.size > C.MATCH_MIN ? [[`${e.size} combo!`, '#8ff0ff', '#0e4a66']] : []), ...(e.chain > 1 ? [[`${e.chain} chain!`, '#ffe14a', '#8a1f12']] : [])];
        words.forEach(([text, color, deep], n) => this.fx[i].push({ kind: 'word', text, color, deep, x: e.x, y: e.y + 1.2 + n * 1.5, big: Math.min(1.7, 0.95 + e.chain * 0.12 + (e.size - 3) * 0.05), born, t: 0, life: 70 }));
        if (words.length && !this.calm) this.shake[i] = Math.max(this.shake[i], Math.min(20, 4 + e.size + e.chain * 3));
        if (e.rows && words.length) words.at(-1)[0] += ` ↑${e.rows}`; // rows it shoves the rival up
      }
      const ball = b.ball, tail = this.trail[i];
      if (ball) { tail.unshift([ball.x, ball.y - b.rowsRisen * C.BALL_UNIT]); tail.length = Math.min(tail.length, 9); } else tail.length = 0;
      this.fx[i] = this.fx[i].filter((f) => ++f.t < f.life);
      if (this.shake[i] > 0) this.shake[i]--;
      if (this.shout[i] > 0) this.shout[i]--;
      if (this.slotPop[i] > 0) this.slotPop[i]--;
      if (this.tug[i] > 0) this.tug[i]--;
      if (this.gale[i] > 0) this.gale[i]--;
      if (this.fired[i] > 0) this.fired[i]--; if (this.lit[i] > 0) this.lit[i]--;
      if (this.jolt[i] > 0) this.jolt[i]--;
      const pose = this.pose[i]; if (pose.hit > 0) pose.hit--; if (pose.toss > 0) pose.toss--;
      // The meter fills as the sparks reach it, not before.
      this.gains[i] = this.gains[i].filter((q) => { if (++q.t < 30) return true; this.jolt[i] = 12; return false; });
      const full = b.ability ? b.charge / C.ABILITY_COST[b.ability] : 0;
      if (full < this.filled[i]) this.filled[i] = Math.max(full, this.filled[i] - 0.05); else if (!this.gains[i].length) this.filled[i] = Math.min(full, this.filled[i] + 0.02);
      if (this.banner[i] && ++this.banner[i].t >= this.banner[i].life) this.banner[i] = null;
      const boom = this.bombs[i];
      if (boom && ++boom.t === C.BOMB_FUSE_TICKS) { this.banner[i] = { kind: 1, t: 0, life: 48 }; this.shake[i] = this.calm ? 0 : 22; }
      if (boom && boom.t > C.BOMB_FUSE_TICKS + 30) this.bombs[i] = null;
    });
    if (match.winner !== null) this.ended++;
    this.orbs = this.orbs.filter((o) => ++o.t < 34);
    this.flights = this.flights.filter((f) => { if (++f.t < f.life) return true; if (f.kept) this.slotPop[f.board] = 14; return false; });
  }

  draw(match, info) {
    const g = this.g; this.side = info.side; this.both = info.both || null;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.scene, 0, 0);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    match.boards.forEach((b, i) => this.board(b, i, info, match));
    const [a, b] = this.wells, s = this.s, bw = s * COLS;
    const mid = this.mid, k = this.k;
    const timed = match.blitz?.seconds, sec = timed ? Math.ceil(match.left / C.TICKS_PER_SECOND) : Math.floor(match.clock / C.TICKS_PER_SECOND), ink = timed && sec <= 10 ? '#ff7a62' : '#fff6dc';
    const lives = match.blitz?.lives ? match.boards[0].lives : null, tall = lives === null ? 48 : 62;
    if (info.mode !== 'tutorial') { // no clock while learning
      g.fillStyle = '#1e1728'; g.fillRect(mid - 44 * k, 4 * k, 88 * k, tall * k); g.fillStyle = '#3b2a5a'; g.fillRect(mid - 41 * k, 7 * k, 82 * k, (tall - 6) * k); g.fillStyle = '#6b4fa0'; g.fillRect(mid - 41 * k, 7 * k, 82 * k, 3 * k);
      this.label(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, mid, 22 * k, 25 * k, ink, 'center', null); this.label(`Speed ${match.boards[0].level + 1}`, mid, 42 * k, 12.5 * k, '#cfc6e4', 'center', null);
      if (lives !== null) this.hearts(mid, 51 * k, lives, Math.max(1, Math.round(1.6 * k * this.dpr)) / this.dpr);
    }
    match.boards.forEach((b, i) => this.fighter(b, i, info, match));
    match.boards.forEach((b, i) => this.slot(b, i, info));
    this.fly(match, info);
    this.arrival(match, info);
    this.score.draw(match, info);
    // Attacks fly from the match to the rival's queue.
    if (!this.calm) for (const o of this.orbs) {
      const slot = o.from ^ info.side, wing = this.wings[slot], to = this.wells[1 - slot], p = o.t / 34, e = p * p * (3 - 2 * p), foot = a.y + s * this.rows + this.F, u = Math.round(s / 5);
      for (let n = 8; n >= 0; n--) { // thrown by the fighter, over the boards and into the rival's queue
        const q = Math.max(0, e - n * 0.04), x0 = wing.x + (slot ? -1 : 1) * wing.w * 0.25, y0 = foot - s * 3, tx = to.x + bw / 2, x = x0 + (tx - x0) * q, y = y0 + (to.y - 10 * k - y0) * q - Math.sin(q * Math.PI) * s * 4.5, z = Math.round((s * (0.45 + Math.min(16, o.size) * 0.028) * (1 - n * 0.09)) / u) * u + u;
        g.fillStyle = n ? (o.rows ? ['#ffe14a', '#ff9a2e', '#ff5a1f', '#c22a1a'] : ['#fff6c8', '#ffe14a', '#ffb52e', '#e5473f'])[n - 1 >> 1] : '#ffffff'; g.fillRect(x - z / 2, y - z / 2, z, z);
        if (o.rows && !n) this.label('↑' + o.rows, x, y, s * 0.8, '#b3450c', 'center', null);
      }
      g.globalAlpha = 1;
    }
    if (match.winner !== null) this.finale(match, info);
    // 3, 2, 1, Go!
    const left = C.COUNTDOWN_TICKS - match.tick;
    if (left > -35) {
      const n = Math.ceil(left / (C.COUNTDOWN_TICKS / 3)), f = left > 0 ? 1 - (left % (C.COUNTDOWN_TICKS / 3)) / (C.COUNTDOWN_TICKS / 3) : -left / 35;
      const size = 130 * k * (this.calm ? 1 : 1 + 0.5 * Math.max(0, 1 - f * 5));
      g.globalAlpha = Math.min(1, (1 - f) * 4);
      this.label(left > 0 ? String(n) : 'Go!', mid, a.y + s * this.rows * 0.28, size, left > 0 ? '#fff6dc' : '#ffe788');
      g.globalAlpha = 1;
    }
  }

  board(b, i, info, match) {
    const slot = i ^ info.side, w = this.wells[slot]; // the local player is always on the left
    const g = this.g, s = this.s, bw = s * COLS, bh = s * this.rows;
    const rise = b.riseAcc / C.RISE_UNITS, cam = Math.round(this.cam[i] * s * this.dpr) / this.dpr / s;
    const px = (x) => w.x + x * s, py = (y) => w.y + (this.rows - 1 - y - rise + cam) * s;

    // Garbage on its way, drawn to scale above the frame.
    const k = this.k, qy = w.y - this.F - 22 * k, u = 3.6 * k; let qx = slot ? Math.max(w.x, this.mid + 50 * k) : w.x;
    const due = b.shoves.reduce((n, q) => n + q.rows, 0) + b.pushing; // rows about to be forced up
    if (due) { const hot = this.age % 8 < 4; g.fillStyle = '#1e1728'; g.fillRect(qx, qy - 1 * k, 36 * k, 17 * k); g.fillStyle = hot ? '#ff7a1f' : '#ffb52e'; g.fillRect(qx + 2 * k, qy + 1 * k, 32 * k, 13 * k); this.label('↑' + due, qx + 18 * k, qy + 7.5 * k, 13 * k, '#3b1a04', 'center', null); qx += 42 * k; }
    for (const q of b.incoming.slice(0, due ? 4 : 5)) {
      const blink = q.at - b.tick < 25 && b.tick % 8 < 4, h = q.h * 6 * k;
      g.fillStyle = blink ? '#ef5a3c' : '#1e1728'; g.fillRect(qx, qy + 15 * k - h - 4 * k, q.w * u + 4 * k, h + 4 * k); g.fillStyle = '#a9b0bf'; g.fillRect(qx + 2 * k, qy + 13 * k - h, q.w * u, h); g.fillStyle = '#eef2f8'; g.fillRect(qx + 2 * k, qy + 13 * k - h, q.w * u, 2 * k);
      qx += q.w * u + 9 * k;
    }

    if (b.ready && match.winner === null) this.primed(b, i, w, bw, bh, this.own(i));
    if (b.held !== null && match.winner === null && info.mode !== 'tutorial') this.armed(b, i, w, bw, bh, this.own(i));
    g.save();
    if (b.surge > 0 && !this.calm && match.winner === null) g.translate(Math.sin(this.age * 1.7) * s * 0.07, Math.cos(this.age * 2.3) * s * 0.09); // rumble
    if (this.shake[i] > 0) g.translate(0, Math.sin(this.shake[i] * 1.9) * Math.min(5, this.shake[i] * 0.35));
    g.beginPath(); g.rect(w.x, w.y, bw, bh); g.clip();
    const well = { x: w.x, y: w.y, w: bw, h: bh };
    if (b.roar > 0 && !this.calm && match.winner === null) g.translate(Math.sin(this.age * 2.1) * s * 0.06, 0);
    if (match.winner === null) deathRoll(this, b, well);
    // Colorblind: gray tiles, flickering back to color at the end.
    const gray = b.gray > 0 && match.winner === null && (this.calm || b.gray > 42 || Math.floor(b.gray / 6) % 2 === 0);
    const tileOf = (c, scared, rock) => (rock ? this.sprites.rock(c) : (gray ? this.sprites.gray(c, scared ? 'scared' : 'normal') : this.sprites.block(c, scared)));
    // The next row, dimmed until it arrives.
    for (let x = 0; x < COLS; x++) g.drawImage(tileOf(b.nextRow[x], false), px(x), py(-1), s, s);
    g.fillStyle = '#0b2b33b0'; g.fillRect(w.x, py(-1), bw, s);

    const heights = Array.from({ length: COLS }, (_, x) => { let y = ROWS; while (y > 0 && (!b.grid[y - 1][x] || b.grid[y - 1][x].s === FALL)) y--; return y; });
    const lost = match.winner !== null && match.winner !== i && !match.blitz;
    const fallen = this.falls(b, i, match); // gone to pieces: drawn by finale() instead
    if (!fallen) for (let y = 0; y < b.grid.length; y++) for (let x = 0; x < COLS; x++) {
      const k = b.grid[y][x];
      if (!k || k.g) continue;
      if (k.s === CLEAR && k.t <= k.p) continue; // already popped, still holding the stack up
      let dx = 0, dy = 0, sx = 1, sy = 1, sprite = null;
      if (k.mix) { // scrambling: blocks spin and flicker through colors, then settle
        const left = Math.min(1, k.t / C.SCRAMBLE_TICKS), c = k.t > 9 ? (Math.floor(this.age / (k.wind ? 7 : 3)) + x * 3 + y * 5) % 4 : k.c;
        g.save(); g.translate(px(x) + s / 2, py(y) + s / 2);
        if (k.wind && !this.calm) { const away = slot ? 1 : -1; g.translate(away * left * s * (0.45 + Math.sin(this.age * 0.33 + y * 0.9 + x * 0.4) * 0.6), Math.sin(this.age * 0.21 + x * 1.7) * s * 0.3 * left); g.rotate(away * left * (0.3 + Math.sin(this.age * 0.4 + x + y) * 0.35)); } // blown downwind, fluttering
        else if (!this.calm) { g.translate(Math.sin(this.age * 0.5 + y * 2) * s * 0.35 * left, Math.cos(this.age * 0.45 + x * 2) * s * 0.35 * left); g.rotate(left * left * Math.PI * 4 * (x % 2 ? 1 : -1)); }
        const z = s * (1 - 0.25 * Math.sin(left * Math.PI)); g.drawImage(tileOf(c, true), -z / 2, -z / 2, z, z); g.restore(); continue;
      }
      if (k.s === SWAP) { const f = k.t / C.SWAP_TICKS; dx = -k.dx * f; dy = -k.dy * f; }
      if (k.s === FALL) dy = k.t / C.FALL_TICKS;
      const scared = lost || k.v || b.roar > 0 || heights[x] >= ROWS - C.DANGER_ROWS;
      if (!this.calm && k.s === IDLE) {
        const since = this.age - (this.landed.get(k) ?? -99);
        if (since < 14) { const q = Math.sin(since / 14 * Math.PI * 2) * (1 - since / 14) * 0.34; sy = 1 - q; sx = 1 + q * 0.6; } // landing squash
        else if (match.winner === i) dy = Math.abs(Math.sin((this.age + x * 5) * 0.13)) * 0.22; // winners dance
        else if (this.age - this.shifted[i] < 9) sx = Math.abs(Math.cos((this.age - this.shifted[i] + 1) / 10 * Math.PI)); // turning over to a new color
        else if (scared && !lost && !k.v) { const q = Math.sin(this.age * 0.42 + y) * 0.07; sy = 1 - Math.abs(q); sx = 1 + q * 0.4; dy = Math.max(0, q); } // danger wobble
      }
      let flash = 0;
      if (k.s === CLEAR && k.bomb) flash = !this.calm && Math.floor(k.t / 4) % 2 ? 0.7 : 0.1;
      else if (k.s === CLEAR) {
        const T = b.T, hold = k.t - (k.p + k.i * T.pop); // flash + face ticks left
        if (hold > T.face) { // an instant of white, then they swell and glow until they go
          const q = 1 - (hold - T.face) / Math.max(1, T.flash); flash = this.calm ? 0.15 : q < 0.26 ? 1 : 0.12 + 0.2 * Math.abs(Math.sin(this.age * 0.5)); if (!this.calm && q >= 0.26) { sx = sy = 1 + Math.sin(q * 11) * 0.07 + q * 0.05; dy += Math.abs(Math.sin(q * 9)) * 0.1; k.c < C.POWER_BASE && (sprite = gray ? this.sprites.gray(k.c, 'happy') : this.sprites.happy(k.c)); }
        }
        else if (T.face) { if (k.c < C.POWER_BASE) sprite = gray ? this.sprites.gray(k.c, 'happy') : this.sprites.happy(k.c); const near = k.t - k.p; if (near < 5 && !this.calm) sx = sy = 1 + (5 - near) * 0.045; }
      }
      const X = px(x + dx) + s * (1 - sx) / 2, Y = py(y + dy) + s * (1 - sy); // squash from the base
      g.drawImage(sprite || tileOf(k.c, !!scared, k.rock), X, Y, s * sx, s * sy);
      if (k.goo) gooTile(this, X, Y, s * sx, s * sy, x * 3 + y);
      if (k.c >= C.POWER_BASE && k.s !== CLEAR) { // power-ups glow so they stand out in the stack
        const q = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.age * 0.13);
        g.strokeStyle = '#ffffff'; g.globalAlpha = 0.35 + q * 0.6; g.lineWidth = s * (0.08 + q * 0.1); g.beginPath(); g.rect(X - s * 0.02, Y - s * 0.02, s * 1.04, s * 1.04); g.stroke(); g.globalAlpha = 1;
      }
      if (flash) { g.globalAlpha = flash; box(g, X, Y, s, s, s * 0.06, k.bomb ? '#ff3a1a' : '#fff'); g.globalAlpha = 1; }
    }
    if (!fallen) for (const p of b.pieces) {
      const dy = p.s === FALL ? p.t / C.GARBAGE_FALL_TICKS : 0;
      const Y = py(p.y + p.h - 1 + dy);
      if (p.s !== CLEAR) { g.drawImage(this.sprites.stone(p.w, p.h), px(p.x), Y, p.w * s, p.h * s); continue; }
      // Breaking: the whole stone flashes, then its bottom row opens into blocks one by one.
      if (p.t > p.open) {
        g.drawImage(this.sprites.stone(p.w, p.h), px(p.x), Y, p.w * s, p.h * s);
        g.globalAlpha = Math.floor(p.t / 3) % 2 && !this.calm ? 0.8 : 0.2; box(g, px(p.x), Y, p.w * s, p.h * s, s * 0.06, '#fff'); g.globalAlpha = 1;
        continue;
      }
      if (p.h > 1) g.drawImage(this.sprites.stone(p.w, p.h - 1), px(p.x), Y, p.w * s, (p.h - 1) * s);
      for (let k = 0; k < p.w; k++) {
        const X = px(p.x + k), y = Y + (p.h - 1) * s, since = p.at[k] - p.t;
        if (since >= 0) { const q = since < 6 && !this.calm ? 0.55 + since * 0.09 : 1; g.drawImage(tileOf(p.colors[k], false), X + s * (1 - q) / 2, y + s * (1 - q) / 2, s * q, s * q); }
        else g.drawImage(this.sprites.stone(1, 1), X, y, s, s);
      }
    }
    if (!fallen) this.vines(b, i, w, py);
    if (gray) { g.save(); g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(w.x, w.y, bw, bh); g.restore(); }
    this.effects(b, i, w, px, py);
    if (match.winner === null) drawAbilities(this, b, i, well, false);
    if (b.ball) this.pinball(b, i);
    if (b.topTimer > 0 && b.topTimer % 20 < 10) { g.fillStyle = '#ef5a3c55'; g.fillRect(w.x, w.y, bw, bh); }

    for (const f of this.fx[i]) {
      if (f.kind === 'chip') { // stone flaking off a petrified block
        const p = f.t / f.life, u = Math.max(1, Math.round(s * this.dpr / 16)) / this.dpr, cx = px(f.x + 0.5), cy = py(f.y + b.rowsRisen - f.born - 0.5);
        for (let k = 0; k < 10; k++) { const a = k * 0.628 + 0.3, d = s * (0.3 + p * (0.5 + k % 3 * 0.25)), z = u * (3 + k % 3) * (1 - p * 0.6); g.fillStyle = k % 2 ? '#98a1ae' : '#59616e'; g.fillRect(cx + Math.cos(a) * d - z / 2, cy + Math.sin(a) * d + p * p * s * 1.4 - z / 2, z, z); }
        continue;
      }
      if (f.kind === 'goo') { // blobs flying off, or landing
        const p = f.t / f.life, u = Math.max(2, Math.round(s / 7)), cx = px(f.x + 0.5), cy = py(f.y + b.rowsRisen - f.born - 0.5);
        for (let k = 0; k < 8; k++) { const a = k * 0.785 + f.x, d = s * (0.3 + p * (0.7 + k % 3 * 0.3)), z = u * (3 - p * 2); g.fillStyle = '#1d5a08'; g.fillRect(cx + Math.cos(a) * d - z / 2 - 1, cy + Math.sin(a) * d + p * p * s * 1.6 - z / 2 - 1, z + 2, z + 2); g.fillStyle = k % 3 ? '#86e02a' : '#efffc8'; g.fillRect(cx + Math.cos(a) * d - z / 2, cy + Math.sin(a) * d + p * p * s * 1.6 - z / 2, z, z); }
        continue;
      }
      if (f.kind === 'snip') { // cut vines: a flash, then leaves and stems fly off
        const p = f.t / f.life, cx = px(f.x + 0.5), cy = py(f.y + b.rowsRisen - f.born - 0.5);
        if (p < 0.25) { g.globalAlpha = 1 - p * 4; box(g, cx - s / 2, cy - s / 2, s, s, 0, '#e9ffd0'); }
        g.globalAlpha = 1 - p;
        for (let k = 0; k < 4 && !this.calm; k++) {
          const a = k * 1.7 + f.x * 1.3, d = s * 1.9 * Math.sqrt(p);
          g.save(); g.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d + p * p * s * 3.5); g.rotate(a + p * 9);
          g.fillStyle = k % 2 ? '#8fe05a' : '#2f7d2a'; g.beginPath(); g.moveTo(-s * 0.3, 0); g.quadraticCurveTo(0, -s * 0.3, s * 0.34, 0); g.quadraticCurveTo(0, s * 0.3, -s * 0.3, 0); g.fill(); g.restore();
        }
        g.globalAlpha = 1;
      }
      if (f.kind === 'dust') {
        if (f.t < 0) continue;
        g.globalAlpha = 0.7 * (1 - f.t / f.life);
        const r = s * (0.16 + 0.25 * f.t / f.life);
        oval(g, px(f.x + 0.5 + (f.x % 2 ? 0.3 : -0.3) * f.t / f.life), py(f.y + b.rowsRisen - f.born - 1) - f.t * s * 0.012, r, r * 0.7, '#dfe4ea');
        g.globalAlpha = 1;
      }
      if (f.kind !== 'pop') continue;
      const p = f.t / f.life, cx = px(f.x + 0.5), cy = py(f.y + b.rowsRisen - f.born - 0.5), power = f.c >= C.POWER_BASE, img = power ? null : this.sprites.happy(f.c), n0 = f.x * 9 + f.y * 31 + f.born * 7;
      if (p < 0.24) { // a cross of light and a ring
        const q = p / 0.24, d = s * (0.5 + q * 0.95), n = s * 0.12 * (1 - q); g.globalAlpha = 1 - q; g.fillStyle = '#ffffff'; g.fillRect(cx - d, cy - n, d * 2, n * 2); g.fillRect(cx - n, cy - d, n * 2, d * 2); g.strokeStyle = power ? '#ffffff' : PALETTE[f.c].light; g.lineWidth = s * 0.13 * (1 - q); g.strokeRect(cx - d * 0.75, cy - d * 0.75, d * 1.5, d * 1.5);
      }
      // The block breaks into nine pieces of its own picture, which tumble away.
      g.globalAlpha = Math.min(1, (1 - p) * 2.2);
      for (let k = 0; k < 9; k++) {
        const i0 = k % 3, j0 = Math.floor(k / 3), a = Math.atan2(j0 - 1 + 0.01, i0 - 1 + rnd(n0 + k) - 0.5), v = s * (0.8 + rnd(n0 + k + 3) * 1.5), e = 1 - (1 - p) ** 3, q = s / 3 * (1 - p * 0.55);
        g.save(); g.translate(cx + (i0 - 1) * s / 3 + Math.cos(a) * v * e, cy + (j0 - 1) * s / 3 + Math.sin(a) * v * e + s * 4.6 * p * p); g.rotate(Math.round((rnd(n0 + k + 5) - 0.5) * 34 * p) / 4);
        if (img) g.drawImage(img, i0 * img.width / 3, j0 * img.height / 3, img.width / 3, img.height / 3, -q / 2, -q / 2, q, q); else { g.fillStyle = k % 2 ? '#fffdf6' : '#1e1728'; g.fillRect(-q / 2, -q / 2, q, q); }
        g.restore();
      }
      g.globalAlpha = 1;
    }
    g.restore();

    // What is acting on this board and for how much longer: one bar each, under one another.
    if (match.winner === null) {
      const k = this.k; let y = w.y + 4 * k;
      if (b.surge > 0 && !this.calm && Math.floor(this.age / 8) % 2) { g.strokeStyle = '#ff5a1f'; g.lineWidth = 6 * k; g.strokeRect(w.x - 5 * k, w.y - 5 * k, bw + 10 * k, bh + 10 * k); } // warning light
      const bars = [...(b.stop > 0 ? [['Stop', Math.min(1, b.stop / 300), '#6fd6ff', '#ffffff']] : []), ...(b.surge > 0 ? [['Speed up', b.surge / C.SURGE_TICKS, '#ff8a1f', '#fff6dc']] : []), ...(b.gray > 0 ? [['Colorblind', b.gray / C.COLORBLIND_TICKS, '#8d8d98', '#fff6dc']] : []),
        ...acting(this, b, i).filter(([n]) => n !== 'nap').map(([n, left, total]) => [ABILITIES[n].bar, left / total, ABILITIES[n].deep, ABILITIES[n].color]), ...(b.tricked ? [['Next power-up tricked', 1, ABILITIES.tricky.deep, ABILITIES.tricky.color]] : [])];
      for (const [text, part, fill, ink] of bars) { g.fillStyle = '#1e1728'; g.fillRect(w.x + 4 * k, y, bw - 8 * k, 16 * k); g.fillStyle = fill; g.fillRect(w.x + 6 * k, y + 2 * k, (bw - 12 * k) * part, 12 * k); g.fillStyle = '#ffffff40'; g.fillRect(w.x + 6 * k, y + 2 * k, (bw - 12 * k) * part, 3 * k); this.label(text, w.x + bw / 2, y + 8.5 * k, Math.min(13 * k, bw / text.length * 1.7), ink); y += 18 * k; }
    }
    const guide = this.guide, own = i === info.side, shown = !guide || (own ? guide.mine && !this.arriving : guide.rival);
    const h = own && shown ? this.hint : null, there = h && h.x === b.cursor.x && h.y === b.cursor.y && !!h.v === b.cursor.vertical;
    if (h) this.spotlight(h, b, px, py, w, bw, bh, there, tileOf);
    g.save(); g.beginPath(); g.rect(w.x - s, w.y - s, bw + s * 2, bh + s * 1.3); g.clip();
    if (match.winner === null && shown) {
      if (b.roar > 0 && !this.calm) g.translate(Math.sin(this.age * 2.7) * s * 0.17, Math.cos(this.age * 3.3) * s * 0.12);
      deathRoll(this, b, well); this.cursor(b.cursor, px, py, own && !!guide);
      if (own && guide?.you) this.you(b.cursor, px, py);
      const c = b.cursor; onCursor(this, b, px(c.x), py(c.y + (c.vertical ? 1 : 0)), s * (c.vertical ? 1 : 2), s * (c.vertical ? 2 : 1));
    }
    if (b.freeze > 0) this.ice(b.cursor, px, py);
    g.restore();
    if (match.winner === null && b.nap > 0) { g.save(); g.beginPath(); g.rect(w.x, w.y, bw, bh); g.clip(); drawAbilities(this, b, i, well, true); g.restore(); }
    // How full the whole board is, in the outer edge of the frame, since the top is not always in view.
    const tall = this.tall[i], fullest = (ROWS - C.DANGER_ROWS) / ROWS, gx = slot ? w.x + bw + this.F * 0.3 : w.x - this.F * 0.3 - 5, hot = tall >= fullest;
    g.fillStyle = '#1e1728'; g.fillRect(gx, w.y, 5, bh);
    g.fillStyle = hot && this.age % 20 < 10 ? '#ffffff' : hot ? '#ff4a2e' : tall > 0.6 ? '#ffc93d' : '#7ddb55'; g.fillRect(gx + 1, w.y + (bh - 2) * (1 - tall) + 1, 3, (bh - 2) * tall);

    for (const f of this.fx[i]) if (f.kind === 'word') { // slams in, hangs, floats off
      const q = this.calm ? 1 : Math.min(1, f.t / 9), pop = this.calm ? 1 : q < 1 ? 2.4 - 1.4 * (1 - (1 - q) ** 3) : 1 + Math.max(0, 14 - f.t) * 0.012, size = s * f.big * (this.own(i) ? 1 : 0.8);
      g.font = `${textSize(size, this.dpr)}px ${FONT}`; const half = Math.min(bw / 2, g.measureText(f.text).width / 2);
      g.save(); g.globalAlpha = Math.min(1, q * 2, (f.life - f.t) / 14); g.translate(Math.max(w.x + half, Math.min(w.x + bw - half, px(f.x + 0.5))), Math.max(w.y + size, py(f.y + b.rowsRisen - f.born - 0.5) - (this.calm ? 0 : f.t * s * 0.012))); g.rotate(-0.07); g.scale(pop, pop);
      this.label(f.text, 0, size * 0.09, size, f.deep, 'center', f.deep); this.label(f.text, 0, 0, size, f.color, 'center', f.deep); g.restore();
    }
    for (const f of this.fx[i]) {
      if (f.kind !== 'card') continue;
      const size = Math.max(22, s * 1.05), grow = this.calm ? 1 : Math.min(1, 0.4 + f.t * 0.12);
      const lift = this.calm ? 0 : Math.min(1, f.t / 16) * s * 0.9;
      const long = f.wide ? size * Math.max(2.5, 0.6 + f.text.length * 0.3) : size, cx = Math.max(w.x + long / 2, Math.min(w.x + bw - long / 2, px(f.x + 0.5)));
      const cy = Math.max(w.y + size / 2, Math.min(w.y + bh - size / 2, py(f.y + b.rowsRisen - f.born - 0.5) - lift)), h = size * grow, l = long * grow;
      g.globalAlpha = Math.min(1, (f.life - f.t) / 10);
      box(g, cx - l / 2 - 2, cy - h / 2 - 2, l + 4, h + 4, 2, '#1e1728');
      box(g, cx - l / 2, cy - h / 2, l, h, 0, '#fff6dc');
      box(g, cx - l / 2 + h * 0.08, cy - h * 0.42, l - h * 0.16, h * 0.84, 0, f.color);
      this.label(f.text, cx, cy + h * 0.03, h * (f.wide ? 0.6 : f.text.length > 2 ? 0.46 : 0.58), '#fff6dc', 'center', null);
      g.globalAlpha = 1;
    }
    const n = this.banner[i];
    if (n && match.winner === null) {
      const look = n.ability ? { ...ABILITIES[n.ability], ...(n.text && { hit: n.text }) } : n.shove ? { hit: `Shoved ${n.shove}!`, color: '#ffb52e', deep: '#8a3a08' } : POWER_LOOK[n.kind], grow = this.calm ? 1 : n.t < 8 ? 0.3 + n.t * 0.11 : 1.07 - Math.min(0.07, (n.t - 8) * 0.012), z = Math.min(bw * 0.19, bw * 1.75 / look.hit.length) * grow;
      g.save(); g.globalAlpha = Math.min(1, (n.life - n.t) / 10); g.translate(w.x + bw / 2, w.y + bh * 0.36); g.rotate(-0.06);
      const half = bw * 0.5 * Math.min(1, n.t / 5 + (this.calm ? 1 : 0.2));
      g.fillStyle = '#241627'; g.fillRect(-half, -z * 0.95, half * 2, z * 1.9); g.fillStyle = look.deep; g.fillRect(-half, -z * 0.95 + 4, half * 2, z * 1.9 - 8);
      this.label(look.hit, 0, 1, z, look.color); g.restore();
    }
  }

  // Where a player's held power-up is shown: beside the top of their board.
  slotAt(slot) { const k = this.k, z = 60 * k; return { x: this.wings[slot].x, y: this.wells[slot].y + z / 2 + 2 * k, z }; }
  slot(b, i, info) {
    const g = this.g, side = i ^ info.side, { x, y, z } = this.slotAt(side), pop = this.slotPop[i], mine = this.own(i), key = this.keyFor(i, 'POWER');
    const arriving = this.flights.some((f) => f.board === i && f.kept), has = b.held !== null && !arriving, look = has && POWER_LOOK[b.held], u = Math.max(2, Math.round(z / 16));
    const plate = (d, c) => { g.fillStyle = c; g.fillRect(x - z / 2 - d, y - z / 2 - d + u, z + d * 2, z + d * 2 - u * 2); g.fillRect(x - z / 2 - d + u, y - z / 2 - d, z + d * 2 - u * 2, z + d * 2); };
    if (!has) { // an empty socket
      plate(2, '#1e1728'); plate(-u, '#2f2840'); g.fillStyle = '#4c4366'; for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.fillRect(x + a * z * 0.2 - u / 2, y + c * z * 0.2 - u / 2, u, u);
      return onSlot(this, b, i, x, y, z);
    }
    // Loaded: rays behind it, a bright pulsing frame in its color, its name, and the button that fires it.
    const beat = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.age * 0.13);
    if (!this.calm) { g.save(); g.translate(x, y); g.globalAlpha = mine ? 0.55 : 0.3; g.fillStyle = look.color; for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); const far = z * (0.72 + 0.1 * Math.sin(this.age * 0.1 + k * 2.4)); g.save(); g.rotate(this.age * 0.012); g.fillRect(z * 0.4, -u, far - z * 0.4, u * 2); g.restore(); } g.restore(); }
    plate(u + 3, '#1e1728'); plate(u + 1, beat > 0.7 ? '#ffffff' : look.color);
    const q = z * (this.calm ? 0.96 : 0.96 + beat * 0.05 + pop * 0.045);
    g.save(); g.imageSmoothingQuality = 'high'; g.drawImage(this.icon(b.held), x - q / 2, y - q / 2, q, q); g.restore();
    if (pop && !this.calm) { g.globalAlpha = pop / 14; const d = (14 - pop) * z * 0.05; g.strokeStyle = '#ffffff'; g.lineWidth = u * 1.5; g.strokeRect(x - z / 2 - d, y - z / 2 - d, z + d * 2, z + d * 2); g.globalAlpha = 1; }
    this.label(look.name, x, y + z / 2 + 17 * this.k, 17 * this.k, look.color);
    if (mine && key && info.mode !== 'tutorial') this.key(key, x + (side ? -1 : 1) * z * 0.46, y - z * 0.42);
    onSlot(this, b, i, x, y, z);
  }
  // A small picture of the button or key.
  key(name, x, y) {
    const g = this.g, face = ['A', 'B', 'X', 'Y', 'Circle', 'Triangle'].includes(name);
    if (face) { this.keys ||= {}; const img = this.keys[name] ||= pixelButton(name), d = Math.max(1, Math.round(24 * this.k * this.dpr / 13)) * 13 / this.dpr; g.imageSmoothingEnabled = false; g.drawImage(img, x - d / 2, y - d / 2, d, d); g.imageSmoothingEnabled = true; return; }
    g.font = `${textSize(13 * this.k, this.dpr)}px ${FONT}`; const k = this.k, w = g.measureText(name).width + 10 * k; g.fillStyle = '#1e1728'; g.fillRect(x - w / 2 - 2, y - 10 * k, w + 4, 20 * k); g.fillStyle = '#e9e4f5'; g.fillRect(x - w / 2, y - 8 * k, w, 14 * k); this.label(name, x, y - 0.5, 13 * k, '#1e1728', 'center', null);
  }
  // While a power-up is held, lights in its color run around the board's frame.
  armed(b, i, w, bw, bh, mine) {
    const g = this.g, { color } = POWER_LOOK[b.held], z = 4 * this.k, F = this.F + 4 * this.k, x = w.x - F, y = w.y - F, W = bw + F * 2, H = bh + F * 2, all = (W + H) * 2, gap = 26, n = Math.floor(all / gap), run = this.calm ? 0 : this.age * 0.5;
    g.fillStyle = color; g.globalAlpha = mine ? 1 : 0.55;
    for (let k = 0; k < n; k++) { let d = (k * all / n + run) % all; const [a, c] = d < W ? [d, 0] : (d -= W) < H ? [W, d] : (d -= H) < W ? [W - d, H] : [0, H - (d - W)]; g.fillRect(x + a - z / 2, y + c - z / 2, z, z); }
    g.globalAlpha = 1;
  }
  // A special that is ready: the whole frame blazes in the character's color, with flames licking up from the top edge.
  primed(b, i, w, bw, bh, mine) {
    const g = this.g, [lite] = who(this.stage.chars[i ^ this.side]).theme.frame, k = this.k, F = this.F, beat = this.calm ? 0.7 : 0.5 + 0.5 * Math.sin(this.age * 0.16), u = Math.max(2, Math.round(3 * k)), x = w.x - F, y = w.y - F, W = bw + F * 2, H = bh + F * 2;
    g.save(); if (!mine) g.globalAlpha = 0.5; const base = g.globalAlpha;
    for (let n = 3; n >= 1; n--) { g.globalAlpha = base * (0.2 + beat * 0.3) * (4 - n) / 3; g.strokeStyle = lite; g.lineWidth = u * 1.5; const d = n * u * 1.5; g.strokeRect(x - d, y - d, W + d * 2, H + d * 2); }
    g.globalAlpha = base * (0.55 + beat * 0.45); g.strokeStyle = beat > 0.6 ? '#ffffff' : lite; g.lineWidth = u * 1.4; g.strokeRect(x, y, W, H);
    if (!this.calm) for (let n = 0; n * u * 2 < W; n++) { const t = Math.max(0, Math.round(2.6 + Math.sin(n * 2.3 + this.age * 0.27) * 1.6 + Math.sin(n * 0.7 - this.age * 0.17) * 1.8)); g.globalAlpha = base; g.fillStyle = lite; g.fillRect(x + n * u * 2, y - t * u, u * 2, t * u); if (t > 2) { g.fillStyle = '#fff6dc'; g.fillRect(x + n * u * 2, y - (t - 2) * u, u * 2, (t - 2) * u); } }
    const f = this.lit[i] / 50; if (f && !this.calm) { g.globalAlpha = base * f; g.lineWidth = u * 3 * f; const d = (1 - f) * 40 * k; g.strokeStyle = '#ffffff'; g.strokeRect(x - d, y - d, W + d * 2, H + d * 2); g.globalAlpha = base * Math.max(0, f - 0.7) * 2; g.fillStyle = '#ffffff'; g.fillRect(w.x, w.y, bw, bh); }
    g.restore();
  }
  // Beside the board: light streaming out from behind the character, and over their head the button to press.
  blaze(x, foot, z, id) {
    const g = this.g, [lite] = who(id).theme.frame, cy = foot - 30 * z;
    for (let n = 0; n < 12; n++) { const a = n * Math.PI / 6 + (this.calm ? 0 : this.age * 0.012); g.save(); g.translate(x, cy); g.rotate(a); g.globalAlpha = n % 2 ? 0.5 : 0.28; g.fillStyle = n % 2 ? lite : '#fff6dc'; for (let q = 0; q < 6; q++) g.fillRect((13 + q * 4) * z, -(1.5 + q * 0.55) * z, 4 * z + 0.5, (3 + q * 1.1) * z); g.restore(); }
    g.globalAlpha = 1;
  }
  call(b, x, y, wide, id, mine, i) {
    const g = this.g, k = this.k, look = ABILITIES[b.ability], [lite] = who(id).theme.frame, on = this.calm || this.age % 30 < 18, bob = this.calm ? 0 : Math.round(Math.sin(this.age * 0.16) * 3) * k, name = mine && this.keyFor(i, 'SPECIAL'), h = (name ? 64 : 26) * k, W = Math.min(wide, 124 * k), Y = y - h - bob, u = Math.max(2, Math.round(3 * k));
    g.fillStyle = '#1e1728'; g.fillRect(x - W / 2 - u, Y - u, W + u * 2, h + u * 2); g.fillRect(x - u * 3, Y + h + u, u * 6, u); g.fillRect(x - u * 2, Y + h + u * 2, u * 4, u);
    g.fillStyle = on ? lite : '#fff6dc'; g.fillRect(x - W / 2, Y, W, h); g.fillRect(x - u * 2, Y + h, u * 4, u); g.fillStyle = look.deep; g.fillRect(x - W / 2 + u, Y + u, W - u * 2, h - u * 2);
    g.font = `${textSize(20 * k, this.dpr)}px ${FONT}`; const size = Math.min(20 * k, 20 * k * (W - u * 6) / g.measureText(look.name).width);
    this.label(look.name, x, Y + 13 * k, size, look.color); if (name) { g.save(); g.translate(x, Y + 41 * k); g.scale(1.6, 1.6); this.key(name, 0, 0); g.restore(); }
  }
  icon(kind) { this.icons ||= new Sprites(184); return this.icons.icon(kind); }

  // Power-ups in motion: into the slot when collected, across to the rival when used.
  fly(match, info) {
    const g = this.g, s = this.s;
    for (const f of this.flights) {
      if (f.ability) {
        const a = this.wells[f.board ^ info.side], t = this.wells[1 - (f.board ^ info.side)], mid = (q, y) => ({ x: q.x + s * COLS / 2, y: q.y + s * this.rows * y });
        drawStrike(this, f, mid(a, 0.6), mid(t, 0.42)); continue;
      }
      const slot = f.board ^ info.side, home = this.slotAt(slot), p = f.t / f.life, look = POWER_LOOK[f.kind];
      let x, y, z, rot = 0, alpha = 1;
      if (f.back) { // out toward the rival, then straight back
        const t = this.wells[slot], out = this.wells[1 - slot], mx = (home.x + out.x + s * COLS / 2) / 2, e = p < 0.45 ? p / 0.45 : 1 - (p - 0.45) / 0.55, to = p < 0.45 ? home : { x: t.x + s * COLS / 2, y: t.y + s * this.rows * 0.36 };
        x = to.x + (mx - to.x) * e; y = to.y + (home.y + s * 3 - to.y) * e; z = home.z + s * 2 * p; rot = this.calm ? 0 : -p * Math.PI * 5;
      } else if (f.attack) {
        const t = this.wells[1 - slot], tx = t.x + s * COLS / 2, ty = t.y + s * this.rows * 0.36, e = p * p * (3 - 2 * p);
        x = home.x + (tx - home.x) * e; y = home.y + (ty - home.y) * e + Math.sin(p * Math.PI) * s * 2; z = home.z + (s * 4.5 - home.z) * e; rot = this.calm ? 0 : p * Math.PI * 4;
        for (let k = 1; k < 6 && !this.calm; k++) { const q = Math.max(0, e - k * 0.05); oval(g, home.x + (tx - home.x) * q, home.y + (ty - home.y) * q, z * 0.34 * (1 - k * 0.14), z * 0.34 * (1 - k * 0.14), look.color + '66'); }
      } else {
        const w = this.wells[slot], b = match.boards[f.board], x0 = w.x + (f.x + 0.5) * s, y0 = this.middle(f.board, f.y + b.riseAcc / C.RISE_UNITS);
        const e = Math.max(0, (p - 0.3) / 0.7), q = e * e;
        if (f.kept) { // leaps out of the stack, shows itself off, then drops into the slot
          const up = 1 - (1 - Math.min(1, p / 0.22)) ** 3, go = Math.max(0, (p - 0.7) / 0.3) ** 2, mx = w.x + s * COLS / 2, my = w.y + s * this.rows * 0.24, large = s * (f.board === info.side ? 3.4 : 2.4);
          x = (x0 + (mx - x0) * up) * (1 - go) + home.x * go; y = (y0 + (my - y0) * up) * (1 - go) + home.y * go; z = (s + (large - s) * up) * (1 - go) + home.z * go;
          if (up > 0.5 && go < 0.25) {
            const on = Math.min(1, (up - 0.5) * 2) * (1 - go * 4), u = Math.max(3, s * 0.16);
            g.save(); g.globalAlpha = on; g.beginPath(); g.rect(w.x, w.y, s * COLS, s * this.rows); g.clip(); g.translate(x, y);
            if (!this.calm) for (let k = 0; k < 12; k++) { g.save(); g.rotate(k * Math.PI / 6 + this.age * 0.02); g.fillStyle = k % 2 ? look.color : '#ffffff'; for (let n = 0; n < 5; n++) g.fillRect(z * 0.62 + n * u * 1.5 + (this.age * 0.4 + k * 3) % (u * 1.5), -u / 2, u, u); g.restore(); }
            g.restore(); g.globalAlpha = on; this.label(`${look.name}!`, x, y + z * 0.5 + s * 0.65, s * 0.95, look.color); g.globalAlpha = 1;
          }
        }
        else { x = x0; y = y0 - s * 0.8 * Math.sin(Math.min(1, p * 2) * Math.PI / 2) + q * s * 3; z = s * 1.6; rot = q; alpha = 1 - q; }
      }
      g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(rot); g.drawImage(this.icon(f.kind), -z / 2, -z / 2, z, z);
      if (!f.attack && !f.kept && !f.back) { g.strokeStyle = '#d92f2f'; g.lineWidth = z * 0.13; g.lineCap = 'round'; g.beginPath(); g.moveTo(-z * 0.36, -z * 0.36); g.lineTo(z * 0.36, z * 0.36); g.moveTo(z * 0.36, -z * 0.36); g.lineTo(-z * 0.36, z * 0.36); g.stroke(); }
      g.restore();
      if (!f.attack && !f.kept && !f.back) { g.globalAlpha = alpha; this.label('Already holding one', Math.max(80, Math.min(this.W - 80, x)), y - s * 1.6, 15); g.globalAlpha = 1; }
    }
  }

  // Effects drawn over a board while a power-up is acting on it.
  effects(b, i, w, px, py) {
    const g = this.g, s = this.s, bw = s * COLS, bh = s * this.rows, t = this.calm ? 0 : this.age;
    if (b.freeze > 0) {
      g.globalAlpha = Math.min(1, b.freeze / 10); g.fillStyle = '#8fe4ff66'; g.fillRect(w.x, w.y, bw, bh);
      for (let k = 0; k < 14; k++) for (const side of [0, 1]) { // ice growing in from the edges
        const y = w.y + bh * k / 13, len = s * (0.9 + ((k * 7 + side * 3) % 5) * 0.32), x = side ? w.x + bw : w.x, d = side ? -1 : 1;
        g.fillStyle = k % 2 ? '#e8fbff' : '#b9f0ff'; g.beginPath(); g.moveTo(x, y - s * 0.75); g.lineTo(x + d * len, y + s * 0.1); g.lineTo(x, y + s * 0.75); g.fill();
      }
      for (let k = 0; k < 18; k++) oval(g, w.x + ((k * 53) % 97) / 97 * bw + Math.sin(t * 0.06 + k) * s * 0.4, w.y + ((k * 31) % 89 / 89 * bh + t * 1.4) % bh, s * 0.1, s * 0.1, '#fff');
      g.globalAlpha = 1;
    }
    if (b.surge > 0) { // arrows racing upward
      g.globalAlpha = Math.min(1, b.surge / 20) * 0.5;
      for (let k = 0; k < 7; k++) for (const x of [0.25, 0.75]) {
        const y = w.y + bh - ((k / 7 * bh + t * 9 + x * bh * 0.14) % bh), cx = w.x + bw * x, z = s * 1.15;
        g.strokeStyle = k % 2 ? '#ffd23d' : '#ff8a1f'; g.lineWidth = s * 0.36; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - z, y + z * 0.7); g.lineTo(cx, y); g.lineTo(cx + z, y + z * 0.7); g.stroke();
      }
      const heat = g.createLinearGradient(0, w.y + bh - s * 5, 0, w.y + bh); heat.addColorStop(0, '#ff5a1f00'); heat.addColorStop(1, '#ff5a1f99'); g.fillStyle = heat; g.fillRect(w.x, w.y + bh - s * 5, bw, s * 5);
      g.globalAlpha = 1;
    }
    const n = this.banner[i];
    if (n?.kind === 2 && n.t < C.SCRAMBLE_TICKS) { // a purple whirlpool
      g.save(); g.translate(w.x + bw / 2, w.y + bh * 0.62); g.rotate(-t * 0.22); g.lineCap = 'round'; g.globalAlpha = 0.6 * Math.min(1, (C.SCRAMBLE_TICKS - n.t) / 12);
      for (let k = 0; k < 5; k++) { g.rotate(Math.PI * 0.4); g.strokeStyle = k % 2 ? '#f0d4ff' : '#a04de8'; g.lineWidth = s * 0.3; g.beginPath(); for (let q = 0; q < 24; q++) { const a = q * 0.16, r = s * 0.4 + q * s * 0.24; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); }
      g.restore();
    }
    const o = this.bombs[i];
    if (o) {
      const cx = px(o.x + 0.5), cy = py(o.y + b.rowsRisen - o.born - 0.5), F = C.BOMB_FUSE_TICKS;
      if (o.t < F) { // target box, then the bomb drops in and swells
        const drop = this.calm ? 1 : Math.min(1, o.t / 14), z = s * (2.1 + (o.t > 14 && !this.calm ? Math.sin(o.t * 0.9) * 0.2 + (o.t - 14) * 0.02 : 0));
        g.strokeStyle = Math.floor(o.t / 4) % 2 ? '#fff' : '#ff3a1a'; g.lineWidth = s * 0.2; g.beginPath(); g.roundRect(cx - s * (o.w + 0.5), cy - s * (o.h + 0.5), s * (o.w * 2 + 1), s * (o.h * 2 + 1), s * 0.35); g.stroke();
        g.drawImage(this.icon(1), cx - z / 2, cy - z / 2 - (1 - drop * drop) * s * 9, z, z);
      } else { // the blast
        const p = (o.t - F) / 30, r = s * (1 + 4.2 * (1 - (1 - p) ** 3));
        g.globalAlpha = Math.max(0, 0.75 - p * 3); g.fillStyle = '#fff'; g.fillRect(w.x, w.y, bw, bh); g.globalAlpha = 1 - p;
        for (const [q, c] of [[1, '#ff5a1f'], [0.74, '#ffb52e'], [0.45, '#fff6c8']]) star(g, cx, cy, r * q * 1.25 * (1 - p * 0.3), p * 0.8 + q, c);
        g.strokeStyle = '#fff6dc'; g.lineWidth = s * 0.5 * (1 - p); g.beginPath(); g.arc(cx, cy, r * 1.15, 0, 7); g.stroke();
        for (let k = 0; k < 12; k++) { const a = k * 0.524 + 0.2, d = r * (1 + (k % 3) * 0.25); box(g, cx + Math.cos(a) * d - s * 0.2, cy + Math.sin(a) * d + p * p * s * 4 - s * 0.2, s * 0.4, s * 0.4, s * 0.1, PALETTE[k % 4].base); }
        g.globalAlpha = 1;
      }
    }
  }

  // The steel ball: chunky pixels, a streak behind it, and at the end it breaks up and fades away.
  pinball(b, i) {
    const g = this.g, s = this.s, o = b.ball, U = C.BALL_UNIT, left = this.wells[i ^ this.side].x, u = Math.max(1, Math.round(s * this.dpr * 0.9 / 12)) / this.dpr;
    const snap = (v) => Math.round(v * this.dpr) / this.dpr, X = (x) => left + x / U * s, Y = (y) => this.middle(i, y / U - 0.5 + b.riseAcc / C.RISE_UNITS);
    const f = o.fade ? 1 - o.fade / C.PINBALL_FADE : 0; // 0 while in play, then up to 1
    if (!this.calm) this.trail[i].forEach(([x, y], k) => { if (!k) return; const z = u * (7 - k * 0.6); g.globalAlpha = (0.42 - k * 0.045) * (1 - f); g.fillStyle = k < 4 ? '#ffe9f6' : '#ff8fd0'; g.fillRect(snap(X(x) - z / 2), snap(Y(y + b.rowsRisen * U) - z / 2), z, z); });
    const cx = snap(X(o.x)), cy = snap(Y(o.y)), warn = !o.fade && (o.t < 60 || o.left < 3) && Math.floor(this.age / 5) % 2; // about to go
    const rows = ['...kkkkkk...', '..kllllmmk..', '.klwwllmmmk.', 'klwwllmmmmdk', 'klwllmmmmmdk', 'kllllmmmmddk', 'kllmmmmmmddk', 'kmmmmmmmdddk', 'kmmmmmmddddk', '.kmmmmddddk.', '..kmdddddk..', '...kkkkkk...'];
    const key = { k: '#1e1728', l: warn ? '#ffd0e6' : '#dfe4f0', w: '#ffffff', m: warn ? '#ff86b8' : '#a4abc0', d: warn ? '#c2447c' : '#6b7188' };
    g.globalAlpha = 1 - f * 0.55;
    rows.forEach((r, y) => [...r].forEach((c, x) => {
      if (c === '.' || ((x * 7 + y * 5 + x * y) % 16) / 16 < f * 1.15) return; // pixels drop out one by one
      const drift = f * f * s * 1.4, a = Math.atan2(y - 5.5, x - 5.5);
      g.fillStyle = key[c]; g.fillRect(snap(cx + (x - 6) * u + Math.cos(a) * drift), snap(cy + (y - 6) * u + Math.sin(a) * drift), u + 0.3, u + 0.3);
    }));
    g.globalAlpha = 1;
    if (!o.fade) this.label(String(o.left), cx, cy - s * 0.85, Math.max(11, s * 0.42), '#ffffff'); // blocks it can still break
  }

  // Thorny vines wound along a tied-up row. They creep across, hold until cut, and shake when tugged.
  vines(b, i, w, py) {
    const g = this.g, s = this.s, bw = s * COLS;
    b.grid.forEach((row, y) => {
      const k = row.find((q) => q?.v);
      if (!k) return;
      const key = `${i}:${k.v}`;
      if (!this.vineAge.has(key)) this.vineAge.set(key, this.age);
      const grow = this.calm ? 1 : Math.min(1, (this.age - this.vineAge.get(key)) / 26), tug = this.tug[i] && this.tugY[i] === y ? this.tug[i] : 0;
      const top = py(y + (k.s === FALL ? k.t / C.FALL_TICKS : 0)), mid = top + s / 2 + (this.calm ? 0 : Math.sin(tug * 1.6) * tug * s * 0.02), end = w.x + bw * grow;
      g.fillStyle = tug ? '#d9371f88' : '#0c2a1050'; g.fillRect(w.x, top, bw * grow, s);
      const at = (x, side) => mid + Math.sin((x - w.x) / s * 1.7 + side * Math.PI) * s * 0.36;
      const [dark, body, lite] = ['#123f17', '#3f9a34', '#9bea66'];
      for (const side of [0, 1]) {
        for (const [color, width] of [[dark, 0.34], [body, 0.22], [lite, 0.07]]) {
          g.strokeStyle = color; g.lineWidth = s * width; g.lineCap = g.lineJoin = 'round'; g.beginPath();
          for (let x = w.x - s * 0.3; x <= end + s * 0.3; x += s * 0.2) g.lineTo(x, at(x, side) - (width < 0.1 ? s * 0.05 : 0));
          g.stroke();
        }
        for (let x = w.x + s * (0.45 + side * 0.9), n = side; x < end; x += s * 1.8, n++) {
          const up = n % 2 ? 1 : -1, sway = this.calm ? 0 : Math.sin(this.age * 0.08 + n * 2) * 0.2;
          g.save(); g.translate(x, at(x, side)); g.rotate(up * 1.1 + sway);
          g.fillStyle = dark; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.35, -s * 0.42, s * 0.84, 0); g.quadraticCurveTo(s * 0.35, s * 0.42, 0, 0); g.fill();
          g.fillStyle = lite; g.beginPath(); g.moveTo(s * 0.08, 0); g.quadraticCurveTo(s * 0.36, -s * 0.29, s * 0.72, 0); g.quadraticCurveTo(s * 0.36, s * 0.08, s * 0.08, 0); g.fill(); g.restore();
        }
      }
    });
  }

  // Tutorial: the board goes dark except for the tiles to move, which swell in turn under a bouncing arrow.
  // No outline, or it would look like a second selector. Once the selector is there they flash.
  spotlight(h, b, px, py, w, bw, bh, there, tileOf) {
    const g = this.g, s = this.s, cells = [[h.x, h.y], h.v ? [h.x, h.y + 1] : [h.x + 1, h.y]], t = this.calm ? 0 : performance.now() / 1000, beat = Math.floor(t * 3) % 2;
    g.fillStyle = there ? '#0a061450' : '#0a06148c'; g.fillRect(w.x, w.y, bw, bh);
    g.save(); g.beginPath(); g.rect(w.x, w.y, bw, bh); g.clip();
    b.grid.forEach((r, y) => r.forEach((k, x) => { if (k?.c >= C.POWER_BASE && k.s === IDLE) g.drawImage(tileOf(k.c, false), px(x), py(y), s, s); })); // power-ups stay lit too
    cells.forEach(([x, y], n) => {
      const k = b.grid[y][x]; if (!k || k.g || k.s !== IDLE) return;
      const z = s * (1 + 0.12 * Math.max(0, Math.sin(t * 6 + n * Math.PI))), cx = px(x) + s / 2, cy = py(y) + s / 2;
      g.drawImage(tileOf(k.c, false), cx - z / 2, cy - z / 2, z, z);
      if (there && beat) { g.fillStyle = '#ffffff73'; g.fillRect(cx - z / 2, cy - z / 2, z, z); }
    });
    g.restore();
    if (!there) this.arrow(px(h.x) + (h.v ? 1 : 2) * s / 2, py(h.y + (h.v ? 1 : 0)) - s * (beat ? 0.4 : 0.18), '#7dff6a');
  }
  arrow(cx, tip, color) { // stepped, so it matches the pixel art
    const g = this.g, u = Math.max(2, Math.round(this.s * 0.16)), rows = [1, 3, 5, 7, 3, 3, 3];
    rows.forEach((n, k) => { g.fillStyle = '#1e1728'; g.fillRect(cx - (n / 2 + 1) * u, tip - (k + 2) * u, (n + 2) * u, 3 * u); });
    rows.forEach((n, k) => { g.fillStyle = color; g.fillRect(cx - n / 2 * u, tip - (k + 1) * u, n * u, u + 0.5); });
  }
  // A tag riding above the selector.
  you(c, px, py) {
    const g = this.g, s = this.s, w = c.vertical ? 1 : 2, x = px(c.x) + w * s / 2, y = py(c.y + (c.vertical ? 1 : 0)) - s * (this.calm || this.age % 40 < 20 ? 0.24 : 0.36), u = Math.max(1, Math.round(s * 0.09)), W = s * 1.5, H = s * 0.8;
    g.fillStyle = '#1e1728'; g.fillRect(x - W / 2 - u, y - H - u * 3, W + u * 2, H + u * 2); g.fillRect(x - u * 3, y - u, u * 6, u); g.fillRect(x - u * 2, y, u * 4, u);
    g.fillStyle = '#ffe14a'; g.fillRect(x - W / 2, y - H - u * 2, W, H); g.fillRect(x - u * 2, y - u * 2, u * 4, u); g.fillRect(x - u, y - u, u * 2, u);
    this.label('You', x, y - H / 2 - u * 1.6, s * 0.74, '#1e1728', 'center', null);
  }
  // Tutorial: the player's character throws the selector, which swoops around the board and slams into place.
  arrive() { this.guide.from = this.age; this.pose[this.side].toss = 28; }
  get arriving() { return this.guide?.from !== undefined && !this.calm && this.age - this.guide.from < ARRIVE; }
  arrival(match, info) {
    if (this.guide?.from === undefined || this.calm) return;
    const g = this.g, s = this.s, i = info.side, w = this.wells[0], c = match.boards[i].cursor, t = this.age - this.guide.from;
    const ex = w.x + (c.x + 1) * s, ey = this.middle(i, c.y), sx = this.wings[0].x + s, sy = w.y + s * this.rows - s * 1.6;
    if (t < ARRIVE) {
      for (const lag of [12, 9, 6, 3, 0]) {
        const p = (t - 8 - lag) / (ARRIVE - 8); if (p <= 0) continue;
        const left = 1 - p * p * (3 - 2 * p), a = p * Math.PI * 2, dx = (sx - ex) * left, dy = (sy - ey) * left, z = 1 + Math.sin(Math.min(1, p * 1.1) * Math.PI) * 0.8;
        g.save(); g.globalAlpha = lag ? 0.4 - lag * 0.026 : 1; g.translate(ex + dx * Math.cos(a) - dy * Math.sin(a), ey + dx * Math.sin(a) + dy * Math.cos(a)); g.rotate(Math.round(left * 24) * Math.PI / 6); g.scale(z, z);
        this.cursor({ x: 0, y: 0, vertical: false }, () => -s, () => -s / 2, true); g.restore();
      }
      return;
    }
    const q = (t - ARRIVE) / 26; if (q >= 1) return; // where it lands: a white flash and a square ring thrown outward
    g.save(); g.globalAlpha = 1 - q; if (q < 0.4) { g.fillStyle = '#fff'; g.fillRect(ex - s, ey - s / 2, s * 2, s); }
    for (const [d, color] of [[0, '#ffe14a'], [0.5, '#ffffff']]) { const o = s * (0.2 + q * 2.6 + d); g.strokeStyle = color; g.lineWidth = s * 0.2 * (1 - q) + 1; g.strokeRect(ex - s - o, ey - s / 2 - o, s * 2 + o * 2, s + o * 2); }
    g.restore();
  }

  // Frozen selector: locked inside a block of ice.
  ice(c, px, py) {
    const g = this.g, s = this.s, w = c.vertical ? 1 : 2, h = c.vertical ? 2 : 1, x = px(c.x) - s * 0.22, y = py(c.y + h - 1) - s * 0.22, W = w * s + s * 0.44, H = h * s + s * 0.44;
    g.globalAlpha = 0.62; box(g, x, y, W, H, s * 0.25, '#9fe8ff'); g.globalAlpha = 1;
    g.strokeStyle = '#fff'; g.lineWidth = s * 0.12; g.beginPath(); g.roundRect(x, y, W, H, s * 0.25); g.stroke();
    g.lineCap = 'round'; g.beginPath(); g.moveTo(x + W * 0.15, y + H * 0.5); g.lineTo(x + W * 0.32, y + H * 0.2); g.moveTo(x + W * 0.3, y + H * 0.6); g.lineTo(x + W * 0.45, y + H * 0.3); g.stroke();
  }

  // The character: reacts to danger, combos and the result.
  // Survival lives, centered on x. u: size of an art pixel.
  hearts(x, y, left, u) {
    const g = this.g, art = ['.kkk.kkk.', 'krrrkrrrk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....'];
    for (let n = 0; n < 3; n++) art.forEach((r, j) => [...r].forEach((c, k) => { if (c !== '.') { g.fillStyle = c === 'k' ? '#1e1728' : n < left ? '#ff4a3a' : '#4a4360'; g.fillRect(Math.round(x - 14.5 * u + n * 10 * u + k * u), Math.round(y + j * u), u, u); } }));
  }

  // Full-length beside their board. They throw what they send, reel when hit, and jump for a good match.
  fighter(b, i, info, match) {
    const g = this.g, slot = i ^ info.side, w = this.wells[slot], wing = this.wings[slot], id = this.stage.chars[slot], s = this.s, k = this.k, bw = s * COLS, bh = s * this.rows, inward = slot ? -1 : 1;
    const shout = this.shout[i], over = match.winner !== null, lost = over && match.winner !== i && !match.blitz, won = over && (match.winner === i || (match.blitz && i === info.side)), { hit, toss } = this.pose[i], calm = this.calm, t = this.age / 60;
    const z = Math.max(1, Math.floor(Math.min(wing.w * 0.92 / PIXELS, bh * 0.44 / 58) * this.dpr)) / this.dpr, foot = w.y + bh + this.F - 4 * k, snap = (n) => Math.round(n * this.dpr) / this.dpr;
    const mood = lost ? 'sad' : b.nap ? 'blink' : won || shout || toss > 6 ? 'happy' : hit > 8 || b.freeze || b.roar || b.roll || b.shift || this.banner[i] && this.banner[i].kind !== 1 && !this.banner[i].good ? 'worried' : b.danger ? 'worried' : 'normal';
    const f = calm ? 0 : toss / 28, swing = f ? Math.sin((1 - f) * Math.PI) : 0, reel = calm ? 0 : hit / 38, look = mood === 'normal' && (this.age + i * 97) % 210 < 8 ? 'blink' : mood;
    const lean = f > 0.72 ? -(1 - f) * 0.9 : swing * 0.34 - reel * 0.3 - (lost ? 0.3 * Math.min(1, this.ended / 30) : 0), hop = calm ? 0 : won || shout > 30 ? Math.abs(Math.sin(t * 7)) * 5 : reel > 0.7 ? (reel - 0.7) * 16 : swing * 4;
    const primed = b.ready && !over; if (primed) this.blaze(wing.x, foot, z, id);
    actor(g, id, wing.x + inward * (swing * 9 - reel * 6) * z, foot, { mood: look, wear: this.stage.wear[slot], z, flip: !!slot, lean, hop, snap, breath: !calm && !lost && Math.sin(t * (b.danger ? 9 : 2.6) + i * 2) > 0.2 ? 1 : 0, flash: !calm && hit > 33 ? 0.85 : 0 });
    let size = 17 * k; g.font = `${textSize(size, this.dpr)}px ${FONT}`; size = Math.max(9 * k, Math.min(size, size * wing.w * 0.94 / g.measureText(info.names[i]).width)); this.label(info.names[i], wing.x, foot + 17 * k, size, who(id).theme.frame[0]);
    if (b.ability) { meter(this, b, id, w.x - this.F, w.y + bh + this.F + 6 * k, bw + this.F * 2, 20 * k, true); gain(this, b, i, w); }
    if (primed && shout <= 40) this.call(b, wing.x, foot - z * 60 - 8 * k, wing.w * 0.94, id, this.own(i), i);
    if (shout > 40 && !over) {
      const text = who(id).shout, h = Math.min(24 * k, wing.w * 0.15);
      g.save(); g.globalAlpha = Math.min(1, shout / 10); g.translate(wing.x, foot - z * 60 - h - hop * z); g.rotate(slot ? 0.07 : -0.07);
      g.font = `${textSize(h, this.dpr)}px ${FONT}`; const half = g.measureText(text).width / 2 + h * 0.5;
      box(g, -half, -h * 0.85, half * 2, h * 1.7, 0, '#1e1728'); box(g, -half + 3, -h * 0.85 + 3, half * 2 - 6, h * 1.7 - 6, 0, '#fff6dc');
      this.label(text, 0, 1, h, who(id).theme.frame[1], 'center', null); g.restore();
    }
  }

  // ---- the end ----
  falls(b, i, match) { return match.winner !== null && !this.calm && (match.blitz ? b.dead : match.winner !== i); }
  // The losing stack comes apart in slow motion under one big word.
  finale(match, info) {
    const g = this.g, { W, H, s, k } = this, t = this.ended / 60, bw = s * COLS;
    match.boards.forEach((b, i) => {
      if (!this.falls(b, i, match)) return;
      const w = this.wells[i ^ info.side], dt = Math.max(0, t - 0.25);
      for (let y = 0; y < b.grid.length; y++) for (let x = 0; x < COLS; x++) {
        const c = b.grid[y][x]; if (!c || c.s === CLEAR) continue;
        const n = y * 8 + x, p = Math.max(0, dt - (15 - Math.min(15, y)) * 0.02 - rnd(n) * 0.12) / SLOW, img = c.g ? this.sprites.stone(1, 1) : this.sprites.block(c.c, true), py = this.middle(i, y + b.riseAcc / C.RISE_UNITS);
        if (!p && py < w.y - s) continue;
        g.save(); g.translate(w.x + (x + 0.5) * s + (x - 3.5) * s * 2.9 * p * (0.6 + rnd(n + 3)), py - s * 7.5 * p * (0.4 + rnd(n + 8)) + s * 26 * p * p); g.rotate(Math.round((rnd(n + 5) - 0.5) * 20 * p) / 4); g.drawImage(img, -s / 2, -s / 2, s, s);
        if (t < 0.12) { g.globalAlpha = 0.8; g.fillStyle = '#fff'; g.fillRect(-s / 2, -s / 2, s, s); } g.restore();
      }
    });
    g.fillStyle = `rgba(16,6,26,${Math.min(0.42, t * 0.6)})`; g.fillRect(0, 0, W, H);
    if (t < 0.5 && !this.calm) { g.fillStyle = `rgba(255,255,255,${0.9 * (1 - t * 2)})`; g.fillRect(0, 0, W, H); }
    const f = this.calm ? 1 : (t - 0.55) / 0.2; if (f <= 0) return;
    const word = match.winner === 'draw' ? 'DRAW!' : match.blitz ? (match.boards[0].dead ? 'OUT OF LIVES!' : 'TIME!') : 'BURIED!', z = 1 + (1 - Math.min(1, f)) ** 3 * 3, u = 4 * k;
    g.save(); g.globalAlpha = Math.min(1, f * 2); g.translate(W / 2, H * 0.5); g.rotate(-0.06); g.scale(z, z); g.fillStyle = '#1e1728'; g.fillRect(-W, -62 * k, W * 2, 124 * k); g.fillStyle = '#d8481f'; g.fillRect(-W, -62 * k + u, W * 2, 124 * k - u * 2); g.fillStyle = '#ff7a4a'; g.fillRect(-W, -62 * k + u, W * 2, u);
    this.label(word, 0, 3 * k, (word.length > 9 ? 78 : 104) * k); g.restore();
  }

  // The selector: a dotted outline around the two chosen blocks. bold: it flashes, for the tutorial.
  cursor(c, px, py, bold = false) {
    const g = this.g, s = this.s, w = c.vertical ? 1 : 2, h = c.vertical ? 2 : 1;
    const x = px(c.x), y = py(c.y + h - 1), lw = Math.max(2, s * 0.13);
    const out = this.calm || this.age % 32 < 16 ? 0 : s * 0.05; // gentle two-step pulse
    g.save();
    const lit = bold && (this.calm || this.age % 24 < 12);
    if (bold) { g.fillStyle = lit ? '#ffe14a70' : '#ffffff1c'; g.fillRect(x, y, w * s, h * s); }
    g.lineCap = 'round';
    for (const [color, width] of [['#12101c', lw * (bold ? 2.7 : 1.9)], [lit ? '#ffe14a' : '#ffffff', lw * (bold ? 1.6 : 1)]]) {
      g.beginPath(); g.roundRect(x - out, y - out, w * s + out * 2, h * s + out * 2, s * 0.2);
      const len = 6 * s + out * 8 - (8 - 2 * Math.PI) * s * 0.2; // perimeter, so dots meet evenly
      g.setLineDash([0.01, len / 24 - 0.01]);
      g.strokeStyle = color; g.lineWidth = width; g.stroke();
    }
    g.restore();
  }
}
