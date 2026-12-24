// How each character ability looks while it acts on a board. All in the game's chunky pixels.
// v is the Renderer, b the board it is happening to, r = { x, y, w, h } the inside of its well.
import * as C from '../core/config.js';
import { ABILITIES } from '../shared/abilities.js';
import { who } from '../shared/roster.js';
import { sprite, drawCharacter } from './characters.js';
import { HEAD, SIZE } from './pixels.js';

const RAINBOW = ['#ff5a5a', '#ffb52e', '#ffe14a', '#6ddb4a', '#4ab8ff', '#b86bff'];
const DARK = '#0b0712';
const ease = (p) => { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); };
const pixels = (rows, key) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = rows[0].length; c.height = rows.length; rows.forEach((r, y) => [...r].forEach((k, x) => { if (key[k]) { g.fillStyle = key[k]; g.fillRect(x, y, 1, 1); } })); return c; };
const stamp = (g, img, x, y, w, h) => { g.imageSmoothingEnabled = false; g.drawImage(img, x, y, w, h); g.imageSmoothingEnabled = true; };

// Goo sits over the tile like a lid with drips. The face still shows below it.
const GOO = [['.kkkkkkkkkkkkkk.', 'kggwwggggggggggk', 'kgwgggggggwgggdk', 'kggggggggggggggk', 'kgggdggggggdgggk', 'kggk.kggggk.kggk', 'kgdk.kgwgdk.kgdk', 'kggk.kggggk.kggk', 'kgdk..kgdk..kggk', 'kggk..kggk..kgdk', 'kgdk...kk...kggk', '.kk.........kgdk', '............kggk', '.............kk.'],
  ['.kkkkkkkkkkkkkk.', 'kgggwwgggggggggk', 'kggwggggggggwggk', 'kdgggggggggggggk', 'kggggggdgggggdgk', 'kggggk..kggk.kgk', 'kgwgdk..kgdk.kgk', 'kggggk..kggk.kkk', '.kgdk...kgdk....', '.kggk...kggk....', '.kgdk....kk.....', '.kggk...........', '..kk............']]
  .map((r) => pixels(r, { k: '#1d5a08', g: '#86e02a', w: '#efffc8', d: '#56ab14' }));
export function gooTile(v, x, y, w, h, seed) {
  const g = v.g, img = GOO[seed % 2], sway = v.calm ? 0 : Math.sin(v.age * 0.09 + seed) * 0.05;
  g.globalAlpha = 0.9; stamp(g, img, x - w * 0.05, y - h * 0.06, w * 1.1, h * (img.height / 16 + sway) * 1.1); g.globalAlpha = 1;
}

const spin = (v) => (v.calm ? 0 : v.age);
const DRAW = {
  // Two heavy lids close over the board, and open again when the two seconds are up.
  nap(v, b, r) {
    const { g, s } = v, since = C.NAP_TICKS - b.nap, shut = Math.min(v.calm ? 1 : ease(since / 18), v.calm ? 1 : ease(b.nap / 14)), u = Math.max(2, Math.round(s / 5)), mid = r.y + r.h * 0.46;
    for (let x = 0; x < r.w; x += u) {
      const n = (x + u / 2) / r.w * 2 - 1, seam = mid + (1 - n * n) * s * 1.5, open = (1 - shut) * r.h * (0.62 - 0.4 * n * n), snap = (q) => Math.round(q / u) * u;
      const top = snap(seam - open), low = snap(seam + open), w = Math.min(u + 0.5, r.w - x);
      g.fillStyle = DARK; g.fillRect(r.x + x, r.y, w, top - r.y); g.fillRect(r.x + x, low, w, r.y + r.h - low);
      g.fillStyle = '#5b4a8c'; g.fillRect(r.x + x, top - u * 2, w, u * 2); g.fillStyle = '#c9b8ff'; g.fillRect(r.x + x, top - u, w, u);
      if (Math.round(x / u) % 5 === 2) { g.fillStyle = '#c9b8ff'; for (let k = 0; k < 5; k++) g.fillRect(r.x + x + n * k * u * 0.7, top + k * u, w, u + 0.5); } // lashes
    }
    if (shut > 0.95) for (let k = 0; k < 3; k++) { // Z z z
      const p = v.calm ? 0.3 + k * 0.2 : ((since + k * 24) % 72) / 72;
      g.globalAlpha = Math.min(1, (1 - p) * 2.5, p * 6); v.label('Z', r.x + r.w * (0.56 + p * 0.26) + Math.sin(p * 9) * s * 0.3, mid - s * (0.4 + p * 4), s * (0.7 + p * 0.9), '#e9e0ff', 'center', '#3a2c6e');
    }
    g.globalAlpha = 1;
  },
  // Streaks of wind, curling gusts and lost feathers, all blowing away from Tango.
  flap(v, b, r, i, t) {
    const { g, s } = v, u = Math.max(2, Math.round(s / 7)), dir = i ^ v.side ? 1 : -1, a = spin(v), out = Math.min(1, t / 10, (C.FLAP_TICKS - t) / 14), X = (p) => (dir > 0 ? r.x + p : r.x + r.w - p);
    g.globalAlpha = 0.28 * out; g.fillStyle = '#bfeaff'; g.fillRect(r.x, r.y, r.w, r.h);
    for (let k = 0; k < 20; k++) {
      const len = s * (1.6 + k % 4), y = r.y + ((k * 47) % 100) / 100 * r.h, p = (a * s * (0.32 + (k % 3) * 0.13) + k * s * 2.3) % (r.w + len) - len, x = X(p), w = dir * len;
      g.globalAlpha = (0.55 + (k % 3) * 0.2) * out; g.fillStyle = k % 4 ? '#ffffff' : '#9adcff'; g.fillRect(x, Math.round(y / u) * u, w, u); if (k % 2) g.fillRect(x + w * 0.25, Math.round(y / u) * u + u, w * 0.45, u);
    }
    for (let k = 0; k < 3; k++) { // gusts: a line that ends in a curl
      const p = (a * s * 0.3 + k * r.w * 0.55) % (r.w * 1.7) - r.w * 0.35, y = r.y + r.h * (0.2 + k * 0.27);
      g.globalAlpha = out;
      for (const [c, z] of [['#1f78b8', u * 2.6], ['#ffffff', u * 1.4]]) { g.fillStyle = c; for (let n = 0; n < 34; n++) { const q = n < 14 ? [n * u * 1.5, 0] : [14 * u * 1.5 + Math.sin((n - 14) * 0.27) * s * (1.05 - (n - 14) * 0.03), -s + Math.cos((n - 14) * 0.27) * s * (1 - (n - 14) * 0.028)]; g.fillRect(X(p + q[0]) - z / 2, y + q[1] - z / 2, z, z); } }
    }
    for (let k = 0; k < 9; k++) { // feathers
      const p = (a * s * 0.17 + k * 61) % (r.w * 1.2) - r.w * 0.1, y = r.y + ((k * 37) % 97) / 97 * r.h + Math.sin(a * 0.12 + k) * s * 0.8;
      g.save(); g.globalAlpha = out; g.translate(X(p), y); g.rotate(a * 0.08 * dir + k); g.fillStyle = '#1e1728'; g.fillRect(-u * 3, -u * 1.5, u * 6, u * 3); g.fillStyle = ['#ff8a3c', '#2b2440', '#ffd23d'][k % 3]; g.fillRect(-u * 2.2, -u * 0.8, u * 4.4, u * 1.6); g.restore();
    }
    g.globalAlpha = 1;
  },
  // A rainbow runs around the edge, and a band of color sweeps the board with every change.
  chameleon(v, b, r) {
    const { g, s } = v, u = Math.max(3, Math.round(s * 0.24)), a = Math.floor(spin(v) / 4), beat = C.SHIFT_EVERY - 1 - (b.shift - 1) % C.SHIFT_EVERY;
    const long = Math.max(8, s * 0.8), edge = (n) => { g.fillStyle = RAINBOW[(n + a) % 6]; };
    let n = 0;
    for (let x = 0; x < r.w; x += long) { edge(n++); g.fillRect(r.x + x, r.y, Math.min(long, r.w - x), u); }
    for (let y = 0; y < r.h; y += long) { edge(n++); g.fillRect(r.x + r.w - u, r.y + y, u, Math.min(long, r.h - y)); }
    for (let x = r.w; x > 0; x -= long) { edge(n++); g.fillRect(r.x + Math.max(0, x - long), r.y + r.h - u, long, u); }
    for (let y = r.h; y > 0; y -= long) { edge(n++); g.fillRect(r.x, r.y + Math.max(0, y - long), u, long); }
    if (!v.calm && beat < 14) RAINBOW.forEach((c, k) => { g.globalAlpha = 0.42 * (1 - beat / 14); g.fillStyle = c; g.fillRect(r.x, r.y + (beat / 14) * (r.h + s * 4) - s * (k * 0.6 + 1), r.w, s * 0.6 + 0.5); });
    g.globalAlpha = 1;
  },
  // Churning river water at both ends, and arrows that say which way everything turns.
  roll(v, b, r) {
    const { g, s } = v, u = Math.max(2, Math.round(s / 6)), a = spin(v), on = Math.min(1, b.roll / 20);
    for (const up of [0, 1]) for (let x = 0; x < r.w; x += u) {
      const wave = (q, z) => Math.round((s * z * (up ? 0.6 : 1) + Math.sin(x / s * 1.4 + a * q * (up ? 1 : -1)) * s * 0.32) / u) * u * on, h1 = wave(0.11, 1.15), h2 = wave(0.17, 0.75), y = (h) => (up ? r.y + r.h - h : r.y), w = Math.min(u + 0.5, r.w - x);
      g.globalAlpha = 0.72; g.fillStyle = '#2f7a5c'; g.fillRect(r.x + x, y(h1), w, h1); g.fillStyle = '#1c5240'; g.fillRect(r.x + x, y(h2), w, h2);
      g.globalAlpha = 1; g.fillStyle = '#d8ffb0'; g.fillRect(r.x + x, up ? r.y + r.h - h1 : r.y + h1 - u, w, u);
    }
    for (let k = 0; k < 10; k++) { const y = r.h - (a * (0.7 + k % 3 * 0.4) + k * 83) % r.h, z = u * (1 + k % 2); g.globalAlpha = 0.7 * on; g.fillStyle = '#d8ffb0'; g.fillRect(r.x + ((k * 41) % 97) / 97 * r.w, r.y + y, z, z); }
    g.globalAlpha = 1;
  },
  // Red closes in from the edges and shudders.
  roar(v, b, r, i, t) {
    const { g, s } = v, on = Math.min(1, b.roar / 16) * (v.calm ? 1 : 0.75 + 0.25 * Math.sin(v.age * 0.7)), u = Math.max(3, Math.round(s * 0.3));
    for (let k = 0; k < 6; k++) { g.globalAlpha = 0.5 * on * (1 - k / 6); g.fillStyle = '#c01818'; const q = k * u; g.fillRect(r.x + q, r.y + q, r.w - q * 2, u); g.fillRect(r.x + q, r.y + r.h - q - u, r.w - q * 2, u); g.fillRect(r.x + q, r.y + q + u, u, r.h - q * 2 - u * 2); g.fillRect(r.x + r.w - q - u, r.y + q + u, u, r.h - q * 2 - u * 2); }
    g.globalAlpha = 1;
    if (t < 44) { // Jinx himself, in your face, and the sound coming off him in rings
      const cx = r.x + r.w / 2, cy = r.y + r.h * 0.6, z = r.w * (v.calm ? 0.8 : 0.55 + ease(t / 10) * 0.4), jolt = v.calm ? 0 : Math.sin(t * 2.4) * s * 0.14;
      for (let k = 0; k < 4 && !v.calm; k++) {
        const p = (t - k * 8) / 26; if (p < 0 || p > 1) continue;
        g.globalAlpha = 1 - p; g.fillStyle = k % 2 ? '#ffe788' : '#ff5a2a';
        for (let n = 0; n < 36; n++) { const w = n * Math.PI / 18, d = r.w * (0.3 + p * 0.9) + (n % 2 ? s * 0.45 : 0); g.fillRect(cx + Math.cos(w) * d - u / 2, cy + Math.sin(w) * d - u / 2, u, u); }
      }
      g.globalAlpha = Math.min(1, (44 - t) / 10); stamp(g, sprite(v.stage.chars[1 - (i ^ v.side)], 'talk'), cx - z / 2 + jolt, cy + z * 0.5 - z * (1 + HEAD / SIZE), z, z * (1 + HEAD / SIZE)); g.globalAlpha = 1;
    }
  },
};
const LEFT = { nap: ['nap', C.NAP_TICKS], roll: ['roll', C.ROLL_TICKS], chameleon: ['shift', C.SHIFT_TICKS], roar: ['roar', C.ROAR_TICKS] };
// Everything acting on this board now, as [name, ticks left, out of].
export function acting(v, b, i) {
  const out = Object.entries(LEFT).filter(([, [k]]) => b[k] > 0).map(([name, [k, total]]) => [name, b[k], total]);
  if (v.gale[i] > 0) out.push(['flap', v.gale[i], C.FLAP_TICKS]);
  return out;
}
// under: below the selector. The lids go over everything.
export function drawAbilities(v, b, i, r, over) {
  for (const [name, left, total] of acting(v, b, i)) if ((name === 'nap') === over) DRAW[name](v, b, r, i, total - left);
}

// Snaps turns the whole board over once as he grabs it.
export function deathRoll(v, b, r) {
  const t = C.ROLL_TICKS - b.roll; if (!b.roll || v.calm) return;
  const { g, s } = v, turn = t < 44 ? ease(t / 44) * Math.PI * 2 : Math.sin((t - 44) * 0.07) * 0.02, z = 1 - 0.3 * Math.sin(Math.min(1, t / 44) * Math.PI);
  g.translate(r.x + r.w / 2, r.y + r.h / 2); g.rotate(turn); g.scale(z, z); g.translate(-r.x - r.w / 2, -r.y - r.h / 2);
}

// Marks on the selector itself. x, y, w, h: its box.
export function onCursor(v, b, x, y, w, h) {
  const { g, s } = v, u = Math.max(2, Math.round(s / 8)), hop = v.calm ? 0 : Math.floor(v.age / 7) % 2 * u;
  const arrow = (ax, ay, dir) => { for (const [c, o] of [['#1e1728', u], ['#e2ff7a', 0]]) { g.fillStyle = c; for (let k = 0; k < 4; k++) g.fillRect(ax + dir * k * u - (dir < 0 ? u : 0) - o, ay - (4 - k) * u - o, u + o * 2, (4 - k) * 2 * u + o * 2); } };
  if (b.roll > 0) { arrow(x - s * 0.62 - hop, y + h / 2, 1); arrow(x + w + s * 0.62 + hop, y + h / 2, -1); } // pointing inward: left is right
  if (b.roar > 0) for (let k = 0; k < 4; k++) { // sweat
    const p = v.calm ? 0.4 : ((v.age * 0.045 + k * 0.25) % 1), side = k % 2 ? 1 : -1, sx = x + w / 2 + side * (w / 2 + s * p * 0.9), sy = y - s * 0.1 - Math.sin(p * Math.PI) * s * 0.7 + (k > 1 ? s * 0.4 : 0);
    g.globalAlpha = 1 - p * 0.6; g.fillStyle = '#1e1728'; g.fillRect(sx - u * 1.5, sy - u * 2, u * 3, u * 4); g.fillStyle = '#8fe4ff'; g.fillRect(sx - u * 0.75, sy - u * 1.25, u * 1.5, u * 2.5); g.globalAlpha = 1;
  }
}

// Zuzu hangs over a power-up slot she has got at; Boomer's shows how many uses are left.
export function onSlot(v, b, i, x, y, z) {
  const g = v.g, u = Math.max(1, Math.round(z / 16));
  if (b.tricked) {
    const on = v.calm || Math.floor(v.age / 9) % 2, d = z / 2 + u * 2, bob = v.calm ? 0 : Math.floor(v.age / 12) % 2 * u;
    for (let k = 0; k < 8; k++) { g.fillStyle = (k + on) % 2 ? '#ffe14a' : '#d8481f'; const p = k * d / 2 - d; g.fillRect(x + (k < 4 ? p : -d), y + (k < 4 ? -d : p - d * 2), k < 4 ? d / 2 + 0.5 : u * 2, k < 4 ? u * 2 : d / 2 + 0.5); g.fillRect(x + (k < 4 ? p : d - u * 2), y + (k < 4 ? d - u * 2 : p - d * 2), k < 4 ? d / 2 + 0.5 : u * 2, k < 4 ? u * 2 : d / 2 + 0.5); }
    drawCharacter(g, v.stage.chars[1 - (i ^ v.side)], 'happy', x, y - z * 0.12 - bob, z * 0.95, { dpr: v.dpr, flip: !(i ^ v.side) });
  }
  if (b.recall > 0) {
    const q = v.calm ? 0 : Math.sin(v.age * 0.15) * u * 0.6, d = z / 2 + u * 2 + q; g.strokeStyle = '#8fc8ff'; g.lineWidth = u * 1.5; g.strokeRect(x - d, y - d, d * 2, d * 2);
    v.label(`x${b.recall}`, x + z * 0.3, y + z * 0.36, z * 0.46, '#ffe14a');
  }
}

// The character's head races across to the rival, trailing its color. p: 0 to 1.
export function drawStrike(v, f, from, to) {
  const { g, s } = v, look = ABILITIES[f.ability], p = f.t / f.life, e = p * p * (3 - 2 * p), at = (q) => [from.x + (to.x - from.x) * q, from.y + (to.y - from.y) * q - Math.sin(q * Math.PI) * s * 2.5], u = Math.max(3, s * 0.3);
  for (let k = 1; k < 9 && !v.calm; k++) { const [x, y] = at(Math.max(0, e - k * 0.045)), z = u * (2.4 - k * 0.2); g.globalAlpha = 1 - k * 0.1; g.fillStyle = k % 2 ? look.color : look.deep; g.fillRect(x - z / 2 + Math.sin(k * 2.2) * u, y - z / 2 + Math.cos(k * 3.1) * u, z, z); }
  g.globalAlpha = 1;
  const [x, y] = at(e), z = s * (2.2 + 1.8 * e); drawCharacter(g, v.stage.chars[f.board ^ v.side], 'happy', x, y + z / 2, z, { dpr: v.dpr, flip: !!(f.board ^ v.side) });
}

// How close the ability is: a segmented bar in the character's colors that heats up as it fills. On wide screens it is
// their pedestal, with the name on it; on narrow ones it runs along the top of the frame.
export function meter(v, b, id, x, y, w, h, named) {
  const { g, dpr } = v, i = v.boards.indexOf(b), look = ABILITIES[b.ability], [lite, dark] = who(id).theme.frame, u = Math.max(2, Math.round(h / 8)), snap = (n) => Math.round(n * dpr) / dpr, box = (X, Y, W, H, c) => { g.fillStyle = c; g.fillRect(snap(X), snap(Y), snap(W), snap(H)); };
  const fired = v.fired[i], ready = b.ready && !fired, full = fired > 40 || ready ? 1 : v.filled[i], hot = full > 0.75, blink = !v.calm && v.age % 8 < 4, jolt = v.calm ? 0 : Math.sin(v.jolt[i] * 1.9) * v.jolt[i] * 0.18, n = Math.max(6, Math.round(w / (h * 0.62)));
  y += jolt; v.meters[i] = { x: x + w * Math.min(0.97, Math.max(0.03, full)), y: y + h / 2 };
  if (hot && !v.calm) for (let k = 0; k * u * 2 < w * full; k++) { // flames along the top once it is nearly there
    const t = Math.max(0, Math.round((full - 0.6) * 5 * (1.2 + Math.sin(k * 2.3 + v.age * 0.31) + Math.sin(k * 0.8 - v.age * 0.19) * 0.7)));
    if (t) { box(x + u + k * u * 2, y - t * u, u * 2, t * u + 1, lite); if (t > 1) box(x + u + k * u * 2, y - (t - 1) * u, u * 2, (t - 1) * u, '#fff6dc'); }
  }
  box(x + u, y, w - u * 2, h, INK); box(x, y + u, w, h - u * 2, INK); // stepped corners
  const ix = x + u, iw = w - u * 2, iy = y + u, ih = h - u * 2, seg = iw / n, shine = v.calm ? -9 : (v.age * 0.35) % (n * 3);
  for (let k = 0; k < n; k++) {
    const f = Math.max(0, Math.min(1, full * n - k)), X = ix + k * seg + 0.5, W = seg - 1.5;
    box(X, iy, W, ih, '#332c47'); if (!f) continue;
    const white = fired ? blink : ready ? !v.calm && v.age % 30 < 8 : hot && blink && k === Math.ceil(full * n) - 1, glint = Math.abs(k - shine) < 1;
    box(X, iy, W * f, ih, white ? '#ffffff' : lite); box(X, iy + ih * 0.68, W * f, ih * 0.32, white ? '#fff6dc' : dark); box(X, iy, W * f, Math.max(1, ih * 0.16), glint || white ? '#ffffff' : '#ffffff90'); if (glint) box(X, iy, W * f, ih, '#ffffff70');
  }
  if (fired && !v.calm) { const q = 1 - fired / 60, d = q * h * 1.6; g.globalAlpha = 1 - q; g.strokeStyle = '#ffffff'; g.lineWidth = u * 1.5; g.strokeRect(x - d, y - d, w + d * 2, h + d * 2); g.globalAlpha = 1; }
  if (named) v.label(ready ? `${look.name} ready!` : look.name, x + w / 2, y + h / 2 + 0.5, (fired && !v.calm ? 19 : ready ? 17 : 14) * v.k, fired || ready ? '#ffe14a' : hot && blink ? '#ffe14a' : '#fff6dc', 'center', INK);
}
const INK = '#1e1728';
// Sparks from a match on their way to the bar.
export function gain(v, b, i, w) {
  const m = v.meters[i], { g, s } = v, lite = who(v.stage.chars[i ^ v.side]).theme.frame[0], u = Math.max(3, Math.round(s * 0.16)); if (!m || v.calm) return;
  for (const q of v.gains[i]) for (let k = 0; k < q.n; k++) {
    const p = Math.min(1, Math.max(0, (q.t - k * 0.7) / 20)); if (!p || p === 1) continue;
    const a = k * 2.4, x0 = w.x + (q.x + 0.5) * s + Math.cos(a) * s * 0.9 * Math.sin(p * 3.1), y0 = v.middle(i, q.y + b.rowsRisen - q.born) + Math.sin(a) * s * 0.9 * Math.sin(p * 3.1), e = p * p, x = x0 + (m.x - x0) * e, y = y0 + (m.y - y0) * e;
    g.fillStyle = INK; g.fillRect(x - u / 2 - 1, y - u / 2 - 1, u + 2, u + 2); g.fillStyle = k % 3 ? lite : '#ffffff'; g.fillRect(x - u / 2, y - u / 2, u, u);
  }
}
