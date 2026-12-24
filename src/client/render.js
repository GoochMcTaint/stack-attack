import * as C from '../core/config.js';
import { SWAP, FALL, CLEAR, IDLE } from '../core/board.js';
import { who } from '../shared/roster.js';
import { isShout } from './audio.js';
import { drawCharacter, PIXELS } from './characters.js';
import { paintBackdrop, pixelSize } from './backdrop.js';
import { Sprites, PALETTE } from './blocks.js';
import { ScoreBars, BAR } from './score.js';
import { POWER_LOOK, box, oval } from './sprites.js';
import { ABILITIES } from '../shared/abilities.js';
import { pixelButton } from './icons.js';
import { drawAbilities, deathRoll, onCursor, onSlot, drawStrike, meter, gain, gooTile, acting } from './abilities.js';

const { COLS, ROWS } = C;
export const FONT = '"Stack Pixel","Trebuchet MS",sans-serif';
// The font's strokes are 3/28 of its size, so text is only sharp at sizes in steps of 28/3 screen pixels.
export const textStep = (dpr) => 28 / 3 / dpr;
export const textSize = (size, dpr) => { const q = textStep(dpr), n = Math.max(1, Math.round(size * 1.26 / q)); return (n * q < 13 ? n + 1 : n) * q; };
const SHOWN = 13; // rows in view on a screen of ordinary shape. The board has more: the view follows the stack up.
const HEADER = 62 + BAR, FRAME = 9;

function star(g, x, y, r, rot, fill) {
  if (r <= 0) return;
  g.beginPath();
  for (let k = 0; k < 8; k++) { const a = rot + k * Math.PI / 4, d = k % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.closePath(); g.fillStyle = fill; g.fill();
}

// Reads a Match and draws it. It never changes game state.
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.insets = { left: 0, right: 0, top: 0, bottom: 0 }; // screen edges to keep clear
    this.stage = { chars: ['pip', 'jinx'], home: 'pip', wear: [[], []] }; // by slot: left board, right board
    this.hint = null; // tutorial: { x, y, v } tiles to point at on the player's board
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
  reset() { this.score.reset(); this.cam = [0, 0]; this.tall = [0, 0]; this.fresh = true; this.fx = [[], []]; this.orbs = []; this.shake = [0, 0]; this.landed = new WeakMap(); this.age = 0; this.shout = [0, 0]; this.flights = []; this.banner = [null, null]; this.bombs = [null, null]; this.slotPop = [0, 0]; this.tug = [0, 0]; this.tugY = [0, 0]; this.vineAge = new Map(); this.trail = [[], []]; this.gale = [0, 0]; this.fired = [0, 0]; this.shifted = [-99, -99]; this.boards = []; this.gains = [[], []]; this.filled = [0, 0]; this.jolt = [0, 0]; this.meters = [null, null]; }

  // Screen height of the middle of row y (which may be fractional) on board i.
  middle(i, y) { return this.wells[i ^ this.side].y + (this.rows - 0.5 - y + this.cam[i]) * this.s; }

  // The view rests at the bottom and slides up just enough to keep air above the stack. Your own selector
  // always wins: go low and the view comes down with you.
  follow(match) {
    match.boards.forEach((b, i) => {
      let top = 0; const rise = b.riseAcc / C.RISE_UNITS;
      for (let y = Math.min(ROWS, b.grid.length) - 1; y >= 0 && !top; y--) if (b.grid[y].some((k) => k && k.s !== FALL)) top = y + 1;
      this.tall[i] = Math.min(1, (top + rise) / ROWS);
      let want = top + rise + 3.6 - this.rows;
      if (i === this.side) want = Math.min(want, b.cursor.y + rise - 1.2);
      want = Math.max(0, Math.min(ROWS - this.rows, want));
      const d = want - this.cam[i]; this.cam[i] = this.fresh || Math.abs(d) < 0.01 ? want : this.cam[i] + d * (this.calm ? 1 : 0.11);
    });
    this.fresh = false;
  }

  layout() {
    const W = this.canvas.clientWidth || 1, H = this.canvas.clientHeight || 1, i = this.insets;
    const dpr = Math.min(3, devicePixelRatio || 1);
    this.canvas.width = W * dpr; this.canvas.height = H * dpr;
    this.dpr = dpr; this.W = W; this.H = H; document.documentElement.style.setProperty('--px', `${textStep(devicePixelRatio || 1)}px`);
    const aw = W - i.left - i.right, ah = H - i.top - i.bottom;
    const fit = Math.min((ah - HEADER - FRAME - 10) / SHOWN, (aw - FRAME * 4 - 14) / (COLS * 2));
    const s = this.s = Math.max(6, Math.floor(fit * dpr) / dpr); // whole device pixels: crisp tiles
    this.rows = Math.min(ROWS, Math.floor((ah - HEADER - FRAME - 10) * dpr) / dpr / s);
    const bw = s * COLS, spare = aw - bw * 2 - FRAME * 4;
    this.gap = Math.max(4, Math.min(260, spare * 0.6));
    const x0 = i.left + (aw - bw * 2 - this.gap - FRAME * 2) / 2;
    this.tuck = this.gap >= 110 ? 0 : Math.max(0, (54 - this.gap - FRAME * 2) / 2); // moves the power slots apart so the clock fits
    const y = i.top + HEADER + Math.max(0, (ah - HEADER - FRAME - 10 - s * this.rows) / 2);
    this.wells = [{ x: x0, y }, { x: x0 + bw + this.gap + FRAME * 2, y }];
    this.sprites = new Sprites(s * dpr);
    this.scene = this.paintScene(W, H, dpr);
  }

  paintScene(W, H, dpr) {
    const c = document.createElement('canvas');
    c.width = this.canvas.width; c.height = this.canvas.height;
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    paintBackdrop(g, W, H, who(this.stage.home).theme);
    // Each well takes its owner's colors, with their home dimly visible inside.
    const s = this.s;
    this.wells.forEach((w, slot) => {
      const { theme: t } = who(this.stage.chars[slot]), bw = s * COLS, bh = s * this.rows, f = FRAME;
      box(g, w.x - f, w.y - f + 5, bw + f * 2, bh + f * 2, 4, '#00000055');
      box(g, w.x - f, w.y - f, bw + f * 2, bh + f * 2, 4, t.frame[1]);
      box(g, w.x - f, w.y - f, bw + f * 2, bh + f * 2 - 3, 4, t.frame[0]);
      g.fillStyle = t.frame[1];
      for (let k = 1; k < 6; k++) { g.fillRect(w.x - f, w.y + bh * k / 6, f, 3); g.fillRect(w.x + bw, w.y + bh * k / 6, f, 3); }
      box(g, w.x - 2, w.y - 2, bw + 4, bh + 4, 1, t.well[0]);
      g.save(); g.beginPath(); g.rect(w.x, w.y, bw, bh); g.clip(); g.translate(w.x, w.y);
      paintBackdrop(g, bw, bh, t, { leaves: false, P: pixelSize(W, H) });
      g.fillStyle = t.well[0]; g.globalAlpha = 0.74; g.fillRect(0, 0, bw, bh);
      g.fillStyle = t.well[1]; g.globalAlpha = 0.4; for (let k = 0; k < COLS; k += 2) g.fillRect(k * s, 0, s, bh);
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
    match.boards.forEach((b, i) => {
      const born = b.rowsRisen;
      for (const e of b.events) {
        if (e.type === 'pop' && !this.calm) this.fx[i].push({ kind: 'pop', x: e.x, y: e.y, c: e.c, born, t: 0, life: 22 });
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
        // Cards rise from the first block: combo size, then chain length.
        const c = e.cells[0], cards = [];
        if (e.size > C.MATCH_MIN) cards.push({ text: String(e.size), color: '#12868a' });
        if (e.chain > 1) cards.push({ text: `${e.chain} chain`, wide: true, color: '#d9432a' });
        if (e.rows) cards.push({ text: `↑${e.rows}`, color: '#d97a12' });
        cards.forEach((k, n) => this.fx[i].push({ kind: 'card', ...k, x: c.x, y: c.y + n * 1.15, born, t: 0, life: 62 }));
      }
      const ball = b.ball, tail = this.trail[i];
      if (ball) { tail.unshift([ball.x, ball.y - b.rowsRisen * C.BALL_UNIT]); tail.length = Math.min(tail.length, 9); } else tail.length = 0;
      this.fx[i] = this.fx[i].filter((f) => ++f.t < f.life);
      if (this.shake[i] > 0) this.shake[i]--;
      if (this.shout[i] > 0) this.shout[i]--;
      if (this.slotPop[i] > 0) this.slotPop[i]--;
      if (this.tug[i] > 0) this.tug[i]--;
      if (this.gale[i] > 0) this.gale[i]--;
      if (this.fired[i] > 0) this.fired[i]--;
      if (this.jolt[i] > 0) this.jolt[i]--;
      // The meter fills as the sparks reach it, not before.
      this.gains[i] = this.gains[i].filter((q) => { if (++q.t < 30) return true; this.jolt[i] = 12; return false; });
      const full = b.ability ? b.charge / C.ABILITY_COST[b.ability] : 0;
      if (full < this.filled[i]) this.filled[i] = Math.max(full, this.filled[i] - 0.05); else if (!this.gains[i].length) this.filled[i] = Math.min(full, this.filled[i] + 0.02);
      if (this.banner[i] && ++this.banner[i].t >= this.banner[i].life) this.banner[i] = null;
      const boom = this.bombs[i];
      if (boom && ++boom.t === C.BOMB_FUSE_TICKS) { this.banner[i] = { kind: 1, t: 0, life: 48 }; this.shake[i] = this.calm ? 0 : 22; }
      if (boom && boom.t > C.BOMB_FUSE_TICKS + 30) this.bombs[i] = null;
    });
    this.orbs = this.orbs.filter((o) => ++o.t < 28);
    this.flights = this.flights.filter((f) => { if (++f.t < f.life) return true; if (f.kept) this.slotPop[f.board] = 14; return false; });
  }

  draw(match, info) {
    const g = this.g; this.side = info.side;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.scene, 0, 0);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    match.boards.forEach((b, i) => this.board(b, i, info, match));
    const [a, b] = this.wells, s = this.s, bw = s * COLS;
    const mid = (a.x + bw + b.x) / 2;
    const timed = match.blitz?.seconds, sec = timed ? Math.ceil(match.left / C.TICKS_PER_SECOND) : Math.floor(match.clock / C.TICKS_PER_SECOND), ink = timed && sec <= 10 ? '#ff7a62' : '#fff6dc';
    const lives = match.blitz?.lives ? match.boards[0].lives : null;
    const time = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    if (this.gap >= 110 && info.mode === 'tutorial') { /* no clock while learning */ } else if (this.gap >= 110) {
      const y = a.y + s * this.rows * 0.47;
      this.label(time, mid, y, 40, ink);
      this.label(`Speed ${match.boards[0].level + 1}`, mid, y + 38, 22);
      if (lives !== null) this.hearts(mid, y + 64, lives, 3);
    } else if (info.mode !== 'tutorial') { this.label(time, mid, a.y - 44, 20, ink); if (lives !== null) this.hearts(mid, a.y - 24, lives, 1); }
    match.boards.forEach((b, i) => { if (!(info.mode === 'tutorial' && i && this.gap >= 110)) this.fighter(b, i, info, match, mid); }); // the coach has his own panel
    match.boards.forEach((b, i) => this.slot(b, i, info));
    this.fly(match, info);
    this.score.draw(match, info);
    // Attacks fly from the match to the rival's queue.
    if (!this.calm) for (const o of this.orbs) {
      const slot = o.from ^ info.side, w = this.wells[slot], to = this.wells[1 - slot], p = o.t / 28, e = p * p * (3 - 2 * p);
      for (let k = 4; k >= 0; k--) {
        const q = Math.max(0, e - k * 0.035), x0 = w.x + (o.x + 0.5) * s, y0 = this.middle(o.from, o.y);
        const x = x0 + (to.x + 20 - x0) * q, y = y0 + (to.y - 23 - y0) * q - Math.sin(q * Math.PI) * s * 4;
        g.globalAlpha = 1 - k * 0.19;
        oval(g, x, y, s * (0.3 + o.size * 0.02) * (1 - k * 0.13), s * (0.3 + o.size * 0.02) * (1 - k * 0.13), k ? (o.rows ? '#ff7a1f' : '#ffd45c') : '#fffbe8');
        if (o.rows && !k) this.label('↑' + o.rows, x, y, s * 0.9, '#b3450c', 'center', null);
      }
      g.globalAlpha = 1;
    }
    // 3, 2, 1, Go!
    const left = C.COUNTDOWN_TICKS - match.tick;
    if (left > -35) {
      const n = Math.ceil(left / (C.COUNTDOWN_TICKS / 3)), f = left > 0 ? 1 - (left % (C.COUNTDOWN_TICKS / 3)) / (C.COUNTDOWN_TICKS / 3) : -left / 35;
      const size = Math.min(110, bw * 0.55) * (this.calm ? 1 : 1 + 0.5 * Math.max(0, 1 - f * 5));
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

    // Narrow screens keep portraits beside the names; wide ones put them between the boards.
    const inset = this.gap >= 110 ? 0 : 46;
    let size = 20;
    g.font = `${textSize(size, this.dpr)}px ${FONT}`;
    const room = this.gap >= 110 ? bw - 56 - Math.min(110, bw * 0.4) : bw - inset - 40 - this.tuck;
    size = Math.max(13, Math.min(size, size * room / g.measureText(info.names[i]).width));
    this.label(info.names[i], slot ? w.x + bw - inset : w.x + inset, w.y - 44, size, '#fff6dc', slot ? 'right' : 'left');
    // Garbage on its way, drawn to scale above the well.
    let qx = slot ? w.x + (this.gap >= 110 ? 58 : 44 + this.tuck) : w.x + inset + 2, u = Math.min(5, (bw - inset - 34 - this.tuck) / 31);
    const due = b.shoves.reduce((n, q) => n + q.rows, 0) + b.pushing; // rows about to be forced up
    if (due) {
      const hot = this.age % 8 < 4;
      box(g, qx - 2, w.y - 33, 34, 20, 6, '#12343a'); box(g, qx, w.y - 31, 30, 16, 4, hot ? '#ff7a1f' : '#ffb52e'); this.label('↑' + due, qx + 15, w.y - 22.5, 15, '#3b1a04', 'center', null);
      qx += 40;
    }
    for (const q of b.incoming.slice(0, due ? 2 : 3)) {
      const blink = q.at - b.tick < 25 && b.tick % 8 < 4;
      box(g, qx - 2, w.y - 31, q.w * u + 4, 16, 4, blink ? '#ef5a3c' : '#12343a');
      box(g, qx, w.y - 29 + (2 - q.h) * 6, q.w * u, q.h * 6, 2, '#dfe4ea');
      qx += q.w * u + 7;
    }

    if (b.held !== null && match.winner === null && info.mode !== 'tutorial') this.armed(b, i, w, bw, bh, i === info.side);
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
    for (let y = 0; y < b.grid.length; y++) for (let x = 0; x < COLS; x++) {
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
        if (since < 14) { const q = Math.sin(since / 14 * Math.PI * 2) * (1 - since / 14) * 0.26; sy = 1 - q; sx = 1 + q * 0.6; } // landing squash
        else if (match.winner === i) dy = Math.abs(Math.sin((this.age + x * 5) * 0.13)) * 0.22; // winners dance
        else if (this.age - this.shifted[i] < 9) sx = Math.abs(Math.cos((this.age - this.shifted[i] + 1) / 10 * Math.PI)); // turning over to a new color
        else if (scared && !lost && !k.v) { const q = Math.sin(this.age * 0.42 + y) * 0.07; sy = 1 - Math.abs(q); sx = 1 + q * 0.4; dy = Math.max(0, q); } // danger wobble
      }
      let flash = 0;
      if (k.s === CLEAR && k.bomb) flash = !this.calm && Math.floor(k.t / 4) % 2 ? 0.7 : 0.1;
      else if (k.s === CLEAR) {
        const T = b.T, hold = k.t - (k.p + k.i * T.pop); // flash + face ticks left
        if (hold > T.face) flash = Math.floor(hold / 3) % 2 && !this.calm ? 0.85 : 0.15;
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
    for (const p of b.pieces) {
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
    this.vines(b, i, w, py);
    if (gray) { g.save(); g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(w.x, w.y, bw, bh); g.restore(); }
    this.effects(b, i, w, px, py);
    if (match.winner === null) drawAbilities(this, b, i, well, false);
    if (b.ball) this.pinball(b, i);
    if (lost) { g.fillStyle = '#0b2b3399'; g.fillRect(w.x, w.y, bw, bh); }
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
      const p = f.t / f.life, cx = px(f.x + 0.5), cy = py(f.y + b.rowsRisen - f.born - 0.5);
      g.globalAlpha = 1 - p;
      // chips of the block fly out to the corners, in its own chunky pixels
      const u = Math.max(1, Math.round(s * this.dpr / 16)) / this.dpr, tint = f.c >= C.POWER_BASE ? '#ffffff' : PALETTE[f.c].light, at = (v) => Math.round(v / u) * u;
      if (p < 0.3) { const q = at(s * (0.3 + p * 1.3)), n = u * 2; g.fillStyle = '#fffbe8'; for (const [a, b, W, H] of [[-1, -1, 1, 0], [-1, 1, 1, 0], [-1, -1, 0, 1], [1, -1, 0, 1]]) g.fillRect(at(cx + a * q), at(cy + b * q), W ? q * 2 : n, H ? q * 2 : n); }
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + 0.39, d = s * (0.25 + Math.sqrt(p) * (k % 2 ? 1.1 : 0.75)), z = u * (p < 0.4 ? 4 : p < 0.7 ? 3 : 2);
        g.fillStyle = k % 2 ? '#fffbe8' : tint; g.fillRect(at(cx + Math.cos(a) * d - z / 2), at(cy + Math.sin(a) * d - z / 2 + p * p * s), z, z);
      }
      g.globalAlpha = 1;
    }
    g.restore();

    // Stop time: the stack is held while this bar runs down.
    if (b.stop > 0 && match.winner === null) {
      box(g, w.x + 4, w.y + 4, bw - 8, 14, 7, '#12343ad0');
      box(g, w.x + 6, w.y + 6, Math.max(10, (bw - 12) * Math.min(1, b.stop / 300)), 10, 5, '#6fd6ff');
      this.label('Stop', w.x + bw / 2, w.y + 11.5, 13);
    }
    if (b.surge > 0 && match.winner === null) {
      const y = w.y + (b.stop > 0 ? 21 : 4);
      if (!this.calm && Math.floor(this.age / 8) % 2) { g.strokeStyle = '#ff5a1f'; g.lineWidth = 6; g.beginPath(); g.roundRect(w.x - 5, w.y - 5, bw + 10, bh + 10, 10); g.stroke(); } // warning light
      box(g, w.x + 4, y, bw - 8, 15, 7, '#5a1c00d8'); box(g, w.x + 6, y + 2, Math.max(10, (bw - 12) * b.surge / C.SURGE_TICKS), 11, 5, '#ff8a1f');
      this.label('Speed up', w.x + bw / 2, y + 8, 13);
    }
    if (b.gray > 0 && match.winner === null) {
      const y = w.y + 4 + (b.stop > 0 ? 17 : 0) + (b.surge > 0 ? 18 : 0);
      box(g, w.x + 4, y, bw - 8, 15, 2, '#1e1728e0'); box(g, w.x + 6, y + 2, Math.max(4, (bw - 12) * b.gray / C.COLORBLIND_TICKS), 11, 0, '#b9b9c0');
      this.label('Colorblind', w.x + bw / 2, y + 8, 13);
    }
    if (match.winner === null) {
      let y = w.y + 4 + (b.stop > 0 ? 17 : 0) + (b.surge > 0 ? 18 : 0) + (b.gray > 0 ? 18 : 0);
      const tricked = b.tricked ? [['tricky', 1, 1]] : [];
      for (const [name, left, total] of [...acting(this, b, i), ...tricked]) {
        if (name === 'nap') continue;
        const look = ABILITIES[name]; box(g, w.x + 4, y, bw - 8, 15, 2, '#1e1728e0'); box(g, w.x + 6, y + 2, Math.max(4, (bw - 12) * left / total), 11, 0, look.deep);
        this.label(look.bar || 'Next power-up tricked', w.x + bw / 2, y + 8, Math.min(13, bw / 13), look.color); y += 18;
      }
    }
    const h = i === info.side ? this.hint : null, there = h && h.x === b.cursor.x && h.y === b.cursor.y && !!h.v === b.cursor.vertical;
    g.save(); g.beginPath(); g.rect(w.x - s, w.y - s, bw + s * 2, bh + s * 1.3); g.clip();
    if (h) this.point(h, px, py, there);
    if (match.winner === null) {
      if (b.roar > 0 && !this.calm) g.translate(Math.sin(this.age * 2.7) * s * 0.17, Math.cos(this.age * 3.3) * s * 0.12);
      deathRoll(this, b, well); this.cursor(b.cursor, px, py, !!h);
      const c = b.cursor; onCursor(this, b, px(c.x), py(c.y + (c.vertical ? 1 : 0)), s * (c.vertical ? 1 : 2), s * (c.vertical ? 2 : 1));
    }
    if (b.freeze > 0) this.ice(b.cursor, px, py);
    g.restore();
    if (match.winner === null && b.nap > 0) { g.save(); g.beginPath(); g.rect(w.x, w.y, bw, bh); g.clip(); drawAbilities(this, b, i, well, true); g.restore(); }
    // How full the whole board is, in the outer edge of the frame, since the top is not always in view.
    const tall = this.tall[i], fullest = (ROWS - C.DANGER_ROWS) / ROWS, gx = slot ? w.x + bw + 2 : w.x - 7, hot = tall >= fullest;
    g.fillStyle = '#1e1728'; g.fillRect(gx, w.y, 5, bh);
    g.fillStyle = hot && this.age % 20 < 10 ? '#ffffff' : hot ? '#ff4a2e' : tall > 0.6 ? '#ffc93d' : '#7ddb55'; g.fillRect(gx + 1, w.y + (bh - 2) * (1 - tall) + 1, 3, (bh - 2) * tall);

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
      const look = n.ability ? { ...ABILITIES[n.ability], ...(n.text && { hit: n.text }) } : n.shove ? { hit: `Shoved ${n.shove}!`, color: '#ffb52e', deep: '#8a3a08' } : POWER_LOOK[n.kind], grow = this.calm ? 1 : n.t < 8 ? 0.3 + n.t * 0.11 : 1.07 - Math.min(0.07, (n.t - 8) * 0.012), z = Math.min(44, bw * 0.19, bw * 1.75 / look.hit.length) * grow;
      g.save(); g.globalAlpha = Math.min(1, (n.life - n.t) / 10); g.translate(w.x + bw / 2, w.y + bh * 0.36); g.rotate(-0.06);
      const half = bw * 0.5 * Math.min(1, n.t / 5 + (this.calm ? 1 : 0.2));
      g.fillStyle = '#241627'; g.fillRect(-half, -z * 0.95, half * 2, z * 1.9); g.fillStyle = look.deep; g.fillRect(-half, -z * 0.95 + 4, half * 2, z * 1.9 - 8);
      this.label(look.hit, 0, 1, z, look.color); g.restore();
    }
    if (match.winner !== null && !(match.blitz && i !== info.side)) {
      const t = match.winner === 'draw' ? 'Draw' : match.blitz ? (b.dead ? 'Out of lives' : 'Time!') : lost ? 'Buried' : 'Winner';
      this.label(t, w.x + bw / 2, w.y + bh * 0.4, Math.min(48, bw * (t.length > 7 ? 0.17 : 0.24)), lost ? '#fff6dc' : '#ffe788');
    }
  }

  // Where a player's held power-up is shown: the inner corner above their board.
  slotAt(slot) {
    const w = this.wells[slot], wide = this.gap >= 110, z = wide ? 48 : 36;
    return { x: slot ? w.x + z / 2 - 2 + this.tuck : w.x + this.s * COLS - z / 2 + 2 - this.tuck, y: w.y - FRAME - z / 2 - 3, z };
  }
  slot(b, i, info) {
    const g = this.g, side = i ^ info.side, { x, y, z } = this.slotAt(side), pop = this.slotPop[i], wide = this.gap >= 110, mine = i === info.side;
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
    if (wide) this.label(look.name, x + (side ? 1 : -1) * (z / 2 + 11), y - 7, 17, look.color, side ? 'left' : 'right');
    if (mine && this.powerKey && info.mode !== 'tutorial') this.key(this.powerKey, x + (side ? 1 : -1) * z * 0.42, y + z * 0.44);
    onSlot(this, b, i, x, y, z);
  }
  // A small picture of the button or key.
  key(name, x, y) {
    const g = this.g, face = ['A', 'B', 'X', 'Y', 'Circle', 'Triangle'].includes(name);
    if (face) { this.keys ||= {}; const img = this.keys[name] ||= pixelButton(name), d = Math.max(1, Math.round(24 * this.dpr / 13)) * 13 / this.dpr; g.imageSmoothingEnabled = false; g.drawImage(img, x - d / 2, y - d / 2, d, d); g.imageSmoothingEnabled = true; return; }
    g.font = `${textSize(13, this.dpr)}px ${FONT}`; const w = g.measureText(name).width + 10; g.fillStyle = '#1e1728'; g.fillRect(x - w / 2 - 2, y - 10, w + 4, 20); g.fillStyle = '#e9e4f5'; g.fillRect(x - w / 2, y - 8, w, 14); this.label(name, x, y - 0.5, 13, '#1e1728', 'center', null);
  }
  // While a power-up is held, lights in its color run around the board's frame.
  armed(b, i, w, bw, bh, mine) {
    const g = this.g, { color } = POWER_LOOK[b.held], z = 4, x = w.x - FRAME - 3, y = w.y - FRAME - 3, W = bw + FRAME * 2 + 6, H = bh + FRAME * 2 + 6, all = (W + H) * 2, gap = 26, n = Math.floor(all / gap), run = this.calm ? 0 : this.age * 0.5;
    g.fillStyle = color; g.globalAlpha = mine ? 1 : 0.55;
    for (let k = 0; k < n; k++) { let d = (k * all / n + run) % all; const [a, c] = d < W ? [d, 0] : (d -= W) < H ? [W, d] : (d -= H) < W ? [W - d, H] : [0, H - (d - W)]; g.fillRect(x + a - z / 2, y + c - z / 2, z, z); }
    g.globalAlpha = 1;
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
            g.restore(); g.globalAlpha = on; this.label(`${look.name}!`, x, y + z * 0.5 + s * 0.65, Math.min(34, s * 0.95), look.color); g.globalAlpha = 1;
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

  // Tutorial: four corner brackets around the target and a bouncing arrow. They sit outside the tiles and
  // under the selector, so the selector is never hidden. Green means "right here".
  point(h, px, py, there) {
    const g = this.g, s = this.s, w = (h.v ? 1 : 2) * s, H = (h.v ? 2 : 1) * s, t = this.calm ? 0 : performance.now() / 1000, beat = Math.floor(t * 3) % 2, out = s * (beat ? 0.42 : 0.28);
    const x = px(h.x) - out, y = py(h.y + (h.v ? 1 : 0)) - out, x2 = x + w + out * 2, y2 = y + H + out * 2, len = s * 0.5, color = there ? '#7dff6a' : '#ffe14a';
    g.save(); g.lineCap = 'butt'; g.lineJoin = 'miter';
    for (const [c, lw] of [['#1e1728', s * 0.36], [color, s * 0.18]]) {
      const e = c === color ? 0 : s * 0.09;
      g.strokeStyle = c; g.lineWidth = lw; g.beginPath();
      for (const [a, b, i, j] of [[x, y, 1, 1], [x2, y, -1, 1], [x, y2, 1, -1], [x2, y2, -1, -1]]) { g.moveTo(a + i * (len + e), b); g.lineTo(a, b); g.lineTo(a, b + j * (len + e)); }
      g.stroke();
    }
    if (!there) { // stepped, so it matches the pixel art
      const u = Math.max(2, Math.round(s * 0.16)), cx = px(h.x) + w / 2, tip = y - s * (beat ? 0.55 : 0.3);
      const rows = [1, 3, 5, 7, 3, 3, 3];
      rows.forEach((n, k) => { g.fillStyle = '#1e1728'; g.fillRect(cx - (n / 2 + 1) * u, tip - (k + 2) * u, (n + 2) * u, 3 * u); });
      rows.forEach((n, k) => { g.fillStyle = color; g.fillRect(cx - n / 2 * u, tip - (k + 1) * u, n * u, u + 0.5); });
    }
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

  fighter(b, i, info, match, mid) {
    const g = this.g, slot = i ^ info.side, w = this.wells[slot], id = this.stage.chars[slot], s = this.s, bw = s * COLS;
    const shout = this.shout[i], lost = match.winner !== null && match.winner !== i && !match.blitz;
    const mood = lost ? 'sad' : b.nap ? 'blink' : b.freeze || b.roar || b.roll || b.shift || this.banner[i] && this.banner[i].kind !== 1 ? 'worried' : shout || match.winner === i ? 'happy' : b.danger ? 'worried' : 'normal';
    const wide = this.gap >= 110;
    const room = wide ? Math.min(this.gap * 0.94, s * this.rows * 0.36) : 46;
    const base = Math.max(1, Math.floor(room * this.dpr / PIXELS)) * PIXELS / this.dpr; // whole-pixel scale that fits
    const pop = wide && shout && !this.calm ? 1 + Math.min(0.25, shout * 0.012) : 1;
    // Old-school idle: the sprite rises by one of its own pixels on the beat, and blinks.
    const grid = Math.max(1, Math.round(base * this.dpr / PIXELS)) / this.dpr, beat = b.danger ? 9 : shout ? 7 : 28;
    const bob = this.calm || lost ? 0 : Math.floor((this.age + i * 11) / beat) % 2 ? grid * (shout && !wide ? 3 : 1) : 0; // small portraits hop instead of growing
    const size = base * pop, look = mood === 'normal' && (this.age + i * 97) % 210 < 8 ? 'blink' : mood;
    const cx = wide ? mid : slot ? w.x + bw - 20 : w.x + 20;
    const foot = (wide ? (slot ? w.y + s * this.rows * (b.ability ? 0.375 : 0.4) : w.y + s * this.rows + FRAME - (b.ability ? 12 : 0)) : w.y - FRAME + 2) - 0;
    if (wide) { box(g, cx - base * 0.46, foot - 8, base * 0.92, 16, 8, who(id).theme.frame[1]); box(g, cx - base * 0.46, foot - 10, base * 0.92, 14, 7, who(id).theme.frame[0]); }
    if (b.ability && wide) meter(this, b, id, mid - this.gap * 0.46, foot - 8, this.gap * 0.92, 24, true); else if (b.ability) meter(this, b, id, w.x - 4, w.y - 12, bw + 8, 11, false);
    if (b.ability) gain(this, b, i, w);
    drawCharacter(g, id, look, cx, foot - (wide ? 8 : 0) - bob, size, { dpr: this.dpr, flip: !!slot, wear: this.stage.wear[slot] });
    if (shout > 40) {
      const text = who(id).shout, z = wide ? Math.min(34, this.gap * 0.17) : 17, x = wide ? cx : slot ? w.x + bw * 0.42 : w.x + bw * 0.58;
      g.save(); g.globalAlpha = Math.min(1, shout / 10); g.translate(x, wide ? foot - size - z * 0.3 : w.y + 26); g.rotate(slot ? 0.07 : -0.07);
      g.font = `${textSize(z, this.dpr)}px ${FONT}`; const half = g.measureText(text).width / 2 + z * 0.5;
      box(g, -half, -z * 0.85, half * 2, z * 1.7, 2, '#1e1728'); box(g, -half + 3, -z * 0.85 + 3, half * 2 - 6, z * 1.7 - 6, 0, '#fff6dc');
      this.label(text, 0, 1, z, who(id).theme.frame[1], 'center', null);
      g.restore();
    }
  }

  // The selector: a dotted outline around the two chosen blocks.
  cursor(c, px, py, bold = false) {
    const g = this.g, s = this.s, w = c.vertical ? 1 : 2, h = c.vertical ? 2 : 1;
    const x = px(c.x), y = py(c.y + h - 1), lw = Math.max(2, s * 0.13);
    const out = this.calm || this.age % 32 < 16 ? 0 : s * 0.05; // gentle two-step pulse
    g.save();
    g.lineCap = 'round';
    for (const [color, width] of [['#12101c', lw * (bold ? 2.5 : 1.9)], ['#ffffff', lw * (bold ? 1.35 : 1)]]) {
      g.beginPath(); g.roundRect(x - out, y - out, w * s + out * 2, h * s + out * 2, s * 0.2);
      const len = 6 * s + out * 8 - (8 - 2 * Math.PI) * s * 0.2; // perimeter, so dots meet evenly
      g.setLineDash([0.01, len / 24 - 0.01]);
      g.strokeStyle = color; g.lineWidth = width; g.stroke();
    }
    g.restore();
  }
}
