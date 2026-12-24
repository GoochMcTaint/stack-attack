// The big scenes: the title with its whole cast, the winner's podium, and the pieces battles are dressed with.
// Everything is drawn on one coarse pixel grid and then enlarged, so all of it shares the same chunky pixels.
import { paintPath } from './backdrop.js';
import { walker, sprite } from './characters.js';
import { PALETTE } from './blocks.js';
import { PLAYABLE, BOSS, who } from '../shared/roster.js';
import { letterTile } from './title.js';

const INK = '#1e1728', TAU = Math.PI * 2, GRID = 267; // GRID: art pixels from top to bottom
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (p) => 1 - (1 - clamp(p)) ** 3;
const spring = (p) => { p = clamp(p) - 1; return p * p * (2.7 * p + 1.7) + 1; };
export const rnd = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };

const tints = new WeakMap();
// The same picture in one flat color.
export function tint(img, color) {
  if (!tints.has(img)) tints.set(img, {});
  const kept = tints.get(img);
  if (!kept[color]) { const [c, g] = make(img.width, img.height); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); kept[color] = c; }
  return kept[color];
}
// A character on their feet at x, y. z: size of an art pixel. lean, hop: how they move. breath: 1 when the upper body
// sinks by a pixel. Whole pixels only: scaling by a percent or two drops rows, which ripple through the picture. flash: 0 to 1, white.
export function actor(g, id, x, y, { mood = 'normal', wear = [], step = 0, lean = 0, hop = 0, breath = 0, flash = 0, flip = false, z = 1, dim = 0, snap = (n) => Math.round(n) } = {}) {
  const img = walker(id, step, mood, wear);
  g.fillStyle = '#00000048'; g.fillRect(snap(x - 13 * z), snap(y - z), 26 * z, 3 * z); g.fillRect(snap(x - 10 * z), snap(y - 2 * z), 20 * z, 5 * z);
  g.save(); g.imageSmoothingEnabled = false; g.translate(snap(x), snap(y - hop * z + z)); if (flip) g.scale(-1, 1); g.transform(1, 0, -lean, 1, 0, 0); g.scale(z, z);
  const h = img.height, waist = h - 13, body = (pic) => { if (!breath) return g.drawImage(pic, -20, -h); g.drawImage(pic, 0, waist + 1, pic.width, 12, -20, -12, pic.width, 12); g.drawImage(pic, 0, 0, pic.width, waist, -20, 1 - h, pic.width, waist); };
  body(img);
  for (const [a, c] of [[flash, '#ffffff'], [dim, '#120c1e']]) if (a) { g.globalAlpha = a; body(tint(img, c)); }
  g.restore();
}
const idle = (t, k, calm) => (calm ? {} : { breath: Math.sin(t * 2.6 + k) > 0.2 ? 1 : 0, mood: (t + k * 1.3) % 3.4 < 0.13 ? 'blink' : 'normal' });

export class Stage {
  constructor(view) { this.view = view; this.homes = new Map(); this.started = 0; this.letters = null; }
  restart() { this.started = performance.now(); }
  // The coarse canvas for a screen this big, and where things go on it.
  grid() {
    const { W, H, dpr } = this.view, P = Math.max(1, Math.round(H * dpr / GRID)) / dpr, a = Math.ceil(W / P), b = Math.ceil(H / P);
    if (!this.low || this.low.width !== a || this.low.height !== b) { [this.low, this.l] = make(a, b); this.homes.clear(); }
    return { P, a, b, l: this.l };
  }
  home(l, id, { P, a, b }) { // still scenery: nothing scrolls past while you read a menu
    if (!this.homes.has(id)) { const { W, H } = this.view, { far, layers, span } = paintPath(W, H, who(id).theme, H * 0.8, P), [c, g] = make(a, b); g.drawImage(far, 0, 0); for (const n of layers) if (!n.front) for (let x = 0; x < a; x += span / P) g.drawImage(n.art, Math.round(x), 0); this.homes.set(id, c); }
    l.drawImage(this.homes.get(id), 0, 0);
  }
  show(P) { const { g, dpr } = this.view; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; const z = Math.round(P * dpr); g.drawImage(this.low, 0, 0, this.low.width * z, this.low.height * z); g.imageSmoothingEnabled = true; g.setTransform(dpr, 0, 0, dpr, 0, 0); }
  shade(amount) { const { g, W, H } = this.view, q = g.createRadialGradient(W / 2, H * 0.45, H * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.68); q.addColorStop(0, '#0c061800'); q.addColorStop(1, `rgba(12,6,24,${amount})`); g.fillStyle = q; g.fillRect(0, 0, W, H); }

  title(hero, wear, boss) {
    const v = this.view, { W, H, g, calm } = v, k = this.grid(), { P, a, b, l } = k, t = calm ? 9 : (performance.now() - this.started) / 1000, right = a - 427, low = b - GRID;
    this.home(l, 'pip', k);
    const by = Math.round(38 + low + (calm ? 0 : Math.sin(t * 0.7) * 2)), idol = sprite(BOSS.id, 'normal'); // Mossgrin looms behind everyone
    l.drawImage(idol, 0, 12, 40, 40, 236 + right, by, 184, 184); l.globalAlpha = 0.62; l.drawImage(tint(idol, '#0e3a40'), 0, 12, 40, 40, 236 + right, by, 184, 184); l.globalAlpha = 1;
    l.fillStyle = '#1b5a4a'; for (let x = 226 + right; x < a; x += 3) { const h = Math.round(14 + Math.sin(x * 0.21) * 5 + Math.sin(x * 0.07) * 6); l.fillRect(x, 205 + low - h, 3, h + 6); }
    for (let n = 0; n < 6; n++) { const x = 60 + n * a / 7; l.globalAlpha = 0.07; l.fillStyle = '#ffe9a8'; for (let y = 0; y < b; y += 3) l.fillRect(Math.round(x - y * 0.42), y, Math.round(16 + y * 0.07), 3); } l.globalAlpha = 1;
    const cast = PLAYABLE.map((c) => c.id).filter((id) => id !== hero), row = [...cast.slice(0, 4), ...cast.slice(4, 7), hero];
    row.forEach((id, n) => {
      const behind = n < 4, x = right + (behind ? 222 + n * 50 : 200 + (n - 4) * 54), y = low + (behind ? 212 : 236), beat = (t + n * 0.37) % 5.2, on = calm ? 1 : clamp((t - 0.35 - n * 0.08) * 2.4), jump = !calm && beat < 0.4 ? Math.sin(beat / 0.4 * Math.PI) * 9 : 0, look = idle(t, n, calm);
      if (on) actor(l, id, x + (1 - ease(on)) * 240, y, { ...look, hop: jump, mood: jump ? 'happy' : look.mood, flip: true, step: on < 1 ? 1 + Math.floor(t * 9) % 4 : 0, dim: behind ? 0.22 : 0, wear: id === hero ? wear : [] });
    });
    if (!calm) for (let n = 0; n < 7; n++) { const p = (t * 0.07 + rnd(n)) % 1, x = Math.round(rnd(n + 5) * a * 1.15 - p * 120 + Math.sin(p * 18 + n) * 12), y = Math.round(p * (b + 24) - 12); l.fillStyle = n % 2 ? '#8fd04a' : '#5da33a'; l.fillRect(x, y, 4, 2); l.fillRect(x + 1, y - 1, 2, 4); }
    const wide = Math.min(a, 190 + 150), slope = 54; l.fillStyle = '#0e081a'; l.globalAlpha = 0.42; for (let y = 0; y < b; y += 2) l.fillRect(0, y, Math.round(187 - slope * y / b), 2); l.globalAlpha = 1;
    this.logo(l, 20, 15, t, 1); this.show(P); this.shade(0.55);
  }
  // Letters drop in one by one, then a glint runs across them now and then.
  logo(l, x, y, t, z) {
    this.letters ||= ['STACK', 'ATTACK'].map((w, r) => [...w].map((ch, n) => letterTile(ch, PALETTE[[0, 2, 3, 1, 0, 2, 1, 3, 2, 0, 1][n + r * 5]])));
    let n = 0; const calm = this.view.calm;
    this.letters.forEach((row, r) => row.forEach((c, i) => {
      const f = calm ? 1 : spring((t - 0.05 * n) / 0.45), hop = !calm && Math.sin(t * 2 - n * 0.5) > 0.93 ? -1 : 0, X = x + (i * 21 + (r ? 0 : 6)) * z, Y = Math.round(y + r * 23 * z - (1 - f) * 90 + hop); n++;
      if (f <= 0 && t < 0.05 * n) return;
      l.drawImage(c, X, Y, 20 * z, 21 * z); const shine = (t * 70) % 520 - i * 21 - r * 12; if (!calm && shine > 0 && shine < 16) { l.globalAlpha = 0.6; l.fillStyle = '#ffffff'; l.fillRect(Math.round(X + shine), Y + 1, 3, 18); l.globalAlpha = 1; }
    }));
  }

  // After a match: your character on a podium on the left; the page writes the result on the dark side.
  podium(id, wear, won, t) {
    const v = this.view, { g, W, H, calm } = v, k = this.grid(), { P, a, b, l } = k, look = who(id).theme, low = b - GRID, cx = Math.round(a * 0.235), time = calm ? 0 : t;
    this.home(l, id, k); l.fillStyle = won ? '#120a1e55' : '#120a1ea0'; l.fillRect(0, 0, a, b);
    if (won) for (let n = 0; n < 14; n++) { l.save(); l.translate(cx, 150 + low); l.rotate(n * TAU / 14 + time * 0.25); l.globalAlpha = 0.13; l.fillStyle = '#ffe788'; l.fillRect(0, -9, 300, 18); l.restore(); }
    const [lite, dark] = look.frame; for (const [x, y, w, h, c] of [[-62, 214, 124, 60, INK], [-60, 216, 120, 60, dark], [-60, 216, 120, 6, lite], [-60, 216, 120, 2, '#ffffff60']]) { l.fillStyle = c; l.fillRect(cx + x, y + low, w, h); }
    l.fillStyle = '#00000030'; for (let n = 0; n < 7; n++) l.fillRect(cx - 54 + n * 16, 229 + low, 12, 30);
    actor(l, id, cx, 217 + low, won ? { mood: 'happy', hop: calm ? 0 : Math.abs(Math.sin(t * 4.2)) * 6, breath: !calm && Math.cos(t * 8.4) > 0.8 ? 1 : 0, z: 2, wear } : { mood: 'sad', breath: Math.sin(time * 1.8) > 0 ? 1 : 0, z: 2, wear });
    if (won && !calm) for (let n = 0; n < 60; n++) { const p = (t * (0.18 + rnd(n) * 0.14) + rnd(n + 3)) % 1; l.fillStyle = ['#e5473f', '#f7c62e', '#2f86e8', '#45b04a', '#ff8fd0'][n % 5]; l.fillRect(Math.round(rnd(n + 7) * a * 0.55 + Math.sin(t * 2 + n) * 8), Math.round(p * (b + 24) - 12), Math.abs(Math.sin(t * 5 + n)) * 3 + 1, 3); }
    if (!won) for (let n = 0; n < 34; n++) { const p = (time * 0.9 + rnd(n)) % 1; l.fillStyle = '#8fb8e060'; l.fillRect(Math.round(rnd(n + 7) * a * 0.6 - p * 16), Math.round(p * b), 1, 7); }
    this.show(P); this.shade(0.4);
    const x = W * 0.47 + (1 - ease(calm ? 1 : t / 0.4)) * W * 0.6, tilt = W * 0.055, slab = (off, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x + tilt + off, 0); g.lineTo(W * 2, 0); g.lineTo(W * 2, H); g.lineTo(x - tilt + off, H); g.closePath(); g.fill(); };
    slab(-9, won ? lite : '#5a5470'); slab(0, 'rgba(16,9,28,.93)');
  }
}

// A carved, studded frame around a board. u: size of an art pixel, the same as the tiles'. The frame is 7 of them thick.
export function carve(g, x, y, w, h, [lite, dark], well, u) {
  const r = (X, Y, a, b, c) => { g.fillStyle = c; g.fillRect(x + X * u, y + Y * u, a * u, b * u); }, A = w / u, B = h / u, f = 7;
  r(-f - 1, -f - 1, A + f * 2 + 2, B + f * 2 + 3, INK); r(-f, -f, A + f * 2, B + f * 2, dark); r(-f, -f, A + f * 2, 2, lite); r(-f, -f, 2, B + f * 2, lite);
  for (let k = 0; k * 16 < B; k++) for (const X of [-f + 2, A + 2]) { const n = Math.min(11, B - k * 16 - 2); r(X, k * 16 + 2, 3, n, lite); r(X, k * 16 + 1 + n, 3, 1, INK); r(X, k * 16 + 2, 1, n, '#ffffff60'); }
  for (let k = 0; k * 16 < A; k++) for (const Y of [-f + 2, B + 2]) { r(k * 16 + 2, Y, 11, 3, lite); r(k * 16 + 2, Y, 11, 1, '#ffffff60'); }
  for (const X of [-f - 2, A - 0.0 + 0]) for (const Y of [-f - 2, B]) { r(X, Y, 9, 9, INK); r(X + 1, Y + 1, 7, 7, '#ffe14a'); r(X + 1, Y + 6, 7, 2, '#c98a10'); r(X + 3, Y + 3, 3, 3, '#e5473f'); r(X + 3, Y + 3, 1, 1, '#ffd0c0'); }
  r(-1, -1, A + 2, B + 2, INK); r(0, 0, A, B, well);
}
