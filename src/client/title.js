// Full-screen menu art: title, backdrops behind the other screens, and the VS splash.
import { who } from '../shared/roster.js';
import { drawCharacter, walker, TALL } from './characters.js';
import { HEAD } from './pixels.js';
import { paintBackdrop, paintPath, wallTile, titleLook, pixelSize } from './backdrop.js';
import { FONT, textSize } from './render.js';
import { PALETTE } from './blocks.js';
import { box } from './sprites.js';

const ease = (t) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
// Drops in, squashes, settles.
const bounce = (t) => { if (t <= 0) return 0; if (t >= 1) return 1; return 1 - Math.abs(Math.cos(t * Math.PI * 2.5)) * (1 - t) ** 2; };

// The logo's letters, 10 x 11, and the 20 x 21 tile they sit on.
const GLYPH = {
  S: ['.########.', '##########', '###....###', '###.......', '#########.', '.#########', '.......###', '###....###', '##########', '.########.'],
  T: ['##########', '##########', '##########', '...####...', '...####...', '...####...', '...####...', '...####...', '...####...', '...####...'],
  A: ['..######..', '.########.', '####..####', '###....###', '###....###', '##########', '##########', '###....###', '###....###', '###....###'],
  C: ['.########.', '##########', '####ooo###', '###ooooooo', '###ooooooo', '###ooooooo', '###ooooooo', '####ooo###', '##########', '.########.'],
  K: ['###...####', '###..####.', '###.####..', '#######...', '######....', '#######...', '###.####..', '###..####.', '###...####', '###....###'],
};
const TILE = 20;
function letterTile(ch, p) {
  const c = document.createElement('canvas'); c.width = TILE; c.height = TILE + 1;
  const g = c.getContext('2d'), r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
  const ink = '#1e1728';
  r(1, 0, 18, 21, ink); r(0, 1, 20, 19, ink); r(1, 1, 18, 19, p.dark); r(1, 1, 18, 16, p.base); r(2, 1, 16, 1, p.light); r(1, 2, 1, 14, p.light); r(3, 2, 6, 1, p.light);
  for (const [px, f] of [[1, ink], [0, '#fff6dc']]) GLYPH[ch].forEach((row, y) => [...row].forEach((k, x) => { if (k === 'o') { if (px) r(5 + x, 4 + y, 1, 1, f); } else if (k === '#') { if (px) r(4 + x, 3 + y, 3, 4, f); else r(5 + x, 4 + y, 1, 1, f); } }));
  return c;
}

export class MenuArt {
  constructor(view) { this.view = view; this.start = performance.now(); this.cache = new Map(); }
  replay() { this.start = performance.now(); }

  backdrop(key, look, title = false) {
    const v = this.view, k = `${key}|${v.canvas.width}x${v.canvas.height}`;
    let c = this.cache.get(k);
    if (!c) {
      if (this.cache.size > 14) this.cache.clear();
      c = document.createElement('canvas'); c.width = v.canvas.width; c.height = v.canvas.height;
      const g = c.getContext('2d'); g.scale(v.dpr, v.dpr); paintBackdrop(g, v.W, v.H, look, { title });
      this.cache.set(k, c);
    }
    v.g.setTransform(1, 0, 0, 1, 0, 0); v.g.drawImage(c, 0, 0); v.g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  }

  title(logo = true) {
    const v = this.view, { g, W, H } = v, t = (performance.now() - this.start) / 1000, calm = v.calm;
    this.backdrop('title', titleLook, true);
    const P = pixelSize(W, H), at = (n) => Math.round(n / P) * P;
    if (!calm) { // a few birds crossing, and glints on the water
      for (let k = 0; k < 4; k++) {
        const x = at(((t * (9 + k * 2) + k * 137) % (W + 120)) - 60), y = at(H * (0.3 + k * 0.045) + Math.sin(t + k * 2) * 6), up = Math.floor(t * 5 + k) % 2;
        g.fillStyle = '#3b3458'; for (const [i, j] of up ? [[-2, -1], [-1, 0], [0, 1], [1, 0], [2, -1]] : [[-2, 1], [-1, 0], [0, 0], [1, 0], [2, 1]]) g.fillRect(x + i * P, y + j * P, P, P);
      }
      for (let k = 0; k < 14; k++) if ((Math.floor(t * 2.5) + k * 3) % 7 < 2) { g.fillStyle = k % 3 ? '#ffffff' : '#fff0b0'; g.fillRect(at(((k * 61) % 100) / 100 * W), at(H * (0.76 + ((k * 37) % 22) / 100)), P * 2, P); }
    }
    if (!logo) return;
    const low = H < 480 && W > H, tall = W < 700 && !low;
    const room = low ? 0 : tall ? 64 : W < 1060 ? 88 : 0; // the player's name and rank sit top left
    const want = low ? Math.min(W * 0.52 / 6.3, H * 0.27) : Math.min(W * 0.94 / 6.3, H * (tall ? 0.13 : 0.17), room && !tall ? (H * 0.42 - room) / 2.2 : 132, 132);
    const z = Math.max(1, Math.floor(want * v.dpr / TILE)) / v.dpr, s = z * TILE; // whole-pixel scale
    const cx = low ? W * 0.29 : W / 2, top = low ? H * 0.2 : Math.max(room, tall ? H * 0.085 : H * 0.06), snap = (n) => Math.round(n * v.dpr) / v.dpr;
    const colors = [0, 2, 3, 1, 0, 2, 1, 3, 2, 0, 1];
    let n = 0;
    g.save(); g.imageSmoothingEnabled = false;
    for (const [r, word] of ['STACK', 'ATTACK'].entries()) for (let k = 0; k < word.length; k++, n++) {
      const order = r ? k : 6 + k, f = calm ? 1 : bounce((t - order * 0.05) / 0.75); // the bottom row lands first
      const x = snap(cx + (k - word.length / 2) * s * 1.04), y = snap(top + r * s * 1.07 - (1 - f) * H * 0.9);
      this.tiles ||= new Map(); const key = word[k] + colors[n];
      if (!this.tiles.has(key)) this.tiles.set(key, letterTile(word[k], PALETTE[colors[n]]));
      g.drawImage(this.tiles.get(key), x, y, s, s + z);
    }
    g.restore();
  }

  // Behind character select and the other screens: that character's home.
  home(id) { this.backdrop(id, who(id).theme); }

  // Behind the Powers page: a tiled wall drifting slowly past.
  wall() {
    const v = this.view, g = v.g, z = Math.round(pixelSize(v.W, v.H) * v.dpr), s = 32 * z, off = v.calm ? 0 : Math.floor((performance.now() - this.start) / 90) % 32 * z;
    this.tile ||= wallTile();
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    for (let y = -off; y < v.canvas.height; y += s) for (let x = -off; x < v.canvas.width; x += s) g.drawImage(this.tile, x, y, s, s);
    g.imageSmoothingEnabled = true; g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  }

  // Walking to the next rival. t: seconds since setting off. Returns { steps, met }.
  journey({ hero, rival, boss, wear = [] }, t) {
    const v = this.view, { g, W, H, dpr } = v, look = who(rival).theme, wide = W > H, low = H < 480;
    const y = Math.round(H * (low ? 0.8 : wide ? 0.72 : 0.62)), key = `${rival}|${W}x${H}`;
    if (this.path?.key !== key) this.path = { key, ...paintPath(W, H, look, y) };
    const { P, span, far, layers } = this.path;
    // Characters are a whole number of screen pixels per art pixel.
    const zoom = Math.max(1, Math.floor(Math.min(W * 0.36 / 40, H * (low ? 0.55 : 0.36) / TALL) * dpr)) / dpr, tall = zoom * TALL, broad = zoom * 40;
    const stop = W / 2 - broad * (wide ? 1.15 : 0.62), there = W / 2 + broad * (wide ? 1.15 : 0.62), enter = stop + broad / 2, trip = W * 0.95, all = enter + trip;
    const f = v.calm ? 1 : Math.min(1, t / 4), s = f < 0.8 ? f / 0.9 : 1 - (1 - f) ** 2 / 0.36; // steady, then slowing to a stop
    const gone = all * s, scroll = Math.max(0, gone - enter), met = f >= 1, snap = (n) => Math.round(n * dpr) / dpr;
    g.save(); g.imageSmoothingEnabled = false;
    g.drawImage(far, 0, 0, far.width * P, far.height * P);
    const strip = (l) => { const x = -Math.round((scroll * l.speed + (l.front ? W * 0.4 : 0)) / P) * P % span; for (let k = x; k < W; k += span) g.drawImage(l.art, k, 0, l.art.width * P, l.art.height * P); };
    for (const l of layers) if (!l.front) strip(l);
    const stride = broad * 0.17, steps = Math.floor(gone / stride);
    const put = (id, step, mood, x, up, size, turn) => {
      const w = 40 * size, h = TALL * size;
      g.fillStyle = '#00000040'; g.fillRect(snap(x - w * 0.3), snap(y - size), w * 0.6, size * 3); g.fillRect(snap(x - w * 0.24), snap(y - size * 2), w * 0.48, size * 5);
      g.save(); g.translate(snap(x), snap(y - up + size)); if (turn) g.scale(-1, 1); g.drawImage(walker(id, step, mood, id === hero && !turn ? wear : []), -w / 2, -h - HEAD * size, w, h + HEAD * size); g.restore();
    };
    const blink = (k) => (t * 1000 + k) % 3400 < 130 ? 'blink' : 'normal';
    const since = t - 4, hop = met && !v.calm && since < 0.5 ? Math.abs(Math.sin(since * Math.PI * 4)) * zoom * 5 : 0;
    // The boss towers over everyone, in the same chunky pixels.
    const rx = there + trip - scroll, big = boss ? Math.max(zoom + 1 / dpr, snap(zoom * 1.35)) : zoom;
    if (rx < W + broad * 1.5) put(rival, 0, blink(900), rx, hop, big, true);
    put(hero, met ? 0 : 1 + steps % 4, blink(0), Math.min(gone - broad / 2, stop), met ? 0 : steps % 2 ? zoom : 0, zoom, false);
    if (met && since < 1.1 && !v.calm) v.label('!', stop, y - tall - zoom * 5, zoom * 11, '#ffe788');
    for (const l of layers) if (l.front) strip(l);
    g.restore();
    return { steps, met };
  }

  // Before a battle. t: seconds since it opened.
  splash({ left, right, names, heading, line, wear = [], tricks = [] }, t) {
    const v = this.view, { g, W, H } = v, k = v.calm ? 1 : ease(t * 2.4), tall = W < H;
    const half = (flip) => { g.beginPath(); if (tall) { g.moveTo(0, flip ? H : 0); g.lineTo(W, flip ? H : 0); g.lineTo(W, H * 0.44); g.lineTo(0, H * 0.56); } else { g.moveTo(flip ? W : 0, 0); g.lineTo(flip ? W : 0, H); g.lineTo(W * 0.44, H); g.lineTo(W * 0.56, 0); } g.closePath(); };
    // On a phone the rival is above; on a wide screen, to the right.
    const sides = tall ? [[right, names[1], false, W * 0.6, H * 0.45, -1], [left, names[0], true, W * 0.38, H * 0.93, 1]] : [[left, names[0], false, W * 0.25, H * 0.86, 1], [right, names[1], true, W * 0.75, H * 0.86, -1]];
    if (this.halves?.size > 6) this.halves.clear(); // before either half is looked up
    for (const [id, , flip] of sides) {
      this.backdrop(id, who(id).theme);
      this.halves ||= new Map();
      const key = `${id}${flip}${v.canvas.width}x${v.canvas.height}`;
      if (!this.halves.has(key)) { const c = document.createElement('canvas'); c.width = v.canvas.width; c.height = v.canvas.height; c.getContext('2d').drawImage(v.canvas, 0, 0); this.halves.set(key, c); }
    }
    for (const [id, , flip, x, y, face] of sides) {
      g.save(); half(flip); g.clip(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.halves.get(`${id}${flip}${v.canvas.width}x${v.canvas.height}`), 0, 0); g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      const z = tall ? Math.min(W * 0.74, H * 0.36) : Math.min(W * 0.4, H * 0.68), slide = (1 - k) * (face > 0 ? -1 : 1) * W * 0.6;
      drawCharacter(g, id, 'normal', x + slide, y, z, { dpr: v.dpr, flip: face < 0, wear: face > 0 ? wear : [] }); g.restore();
    }
    g.strokeStyle = '#fff6dc'; g.lineWidth = 8; g.beginPath(); if (tall) { g.moveTo(-9, H * 0.56); g.lineTo(W + 9, H * 0.44); } else { g.moveTo(W * 0.44, H + 9); g.lineTo(W * 0.56, -9); } g.stroke();
    for (const [, name, , x, y, face] of sides) v.label(name, tall ? (face > 0 ? W - 18 : 18) : x, tall ? (face > 0 ? H - 40 : H * 0.4) : H * 0.93 - (tricks.length ? 6 : 0), tall ? 34 : 46, '#fff6dc', tall ? (face > 0 ? 'right' : 'left') : 'center');
    for (const [, , , x, , face] of sides) { const trick = tricks[face > 0 ? 0 : 1]; if (trick) v.label(trick, tall ? (face > 0 ? W - 18 : 18) : x, tall ? (face > 0 ? H - 12 : H * 0.4 + 28) : H * 0.93 + 29, tall ? 17 : 19, '#ffe14a', tall ? (face > 0 ? 'right' : 'left') : 'center'); }
    const pop = v.calm ? 1 : 1 + 1.5 * (1 - ease((t - 0.25) * 4)); g.globalAlpha = v.calm ? 1 : ease((t - 0.25) * 6); v.label('VS', W / 2, H / 2, Math.min(130, W * 0.24) * pop, '#ffe788'); g.globalAlpha = 1;
    v.label(heading, W / 2, 30, 26);
    if (line && (t > 0.6 || v.calm)) {
      const size = tall ? 18 : 24; g.font = `${textSize(size, v.dpr)}px ${FONT}`;
      const words = line.split(' '), rows = [''], max = tall ? W * 0.62 : W * 0.32;
      for (const w of words) { const next = (rows.at(-1) + ' ' + w).trim(); if (g.measureText(next).width > max) rows.push(w); else rows[rows.length - 1] = next; }
      const bw = Math.max(...rows.map((r) => g.measureText(r).width)) + 32, bh = rows.length * size * 1.3 + 22, x = tall ? 14 : W * 0.75 - bw / 2, y = tall ? 50 : H * 0.1;
      box(g, x - 3, y - 3, bw + 6, bh + 6, 3, '#1e1728'); box(g, x, y, bw, bh, 0, '#fffaf0');
      rows.forEach((r, i) => v.label(r, x + bw / 2, y + 11 + size * 0.65 + i * size * 1.3, size, '#241627', 'center', null));
    }
  }
}
