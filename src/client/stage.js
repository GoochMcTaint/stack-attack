// The big scenes: the title, the winner's podium, and the pieces battles are dressed with.
// Everything is drawn on one coarse pixel grid and then enlarged, so all of it shares the same chunky pixels.
import { paintPath } from './backdrop.js';
import { walker, sprite } from './characters.js';
import { PALETTE, Sprites } from './blocks.js';
import { BOSS, who } from '../shared/roster.js';
import { letterTile } from './title.js';
import { HEAD, SIZE } from './pixels.js';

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
export function actor(g, id, x, y, { mood = 'normal', wear = [], step = 0, lean = 0, hop = 0, breath = 0, flash = 0, flip = false, z = 1, dim = 0, rim = null, snap = (n) => Math.round(n) } = {}) {
  const img = walker(id, step, mood, wear);
  if (!rim) g.fillStyle = '#00000048', g.fillRect(snap(x - 13 * z), snap(y - z), 26 * z, 3 * z), g.fillRect(snap(x - 10 * z), snap(y - 2 * z), 20 * z, 5 * z);
  g.save(); g.imageSmoothingEnabled = false; g.translate(snap(x), snap(y - hop * z + z)); if (flip) g.scale(-1, 1); g.transform(1, 0, -lean, 1, 0, 0); g.scale(z, z);
  const h = img.height, waist = h - 13, body = (pic) => { if (!breath) return g.drawImage(pic, -20, -h); g.drawImage(pic, 0, waist + 1, pic.width, 12, -20, -12, pic.width, 12); g.drawImage(pic, 0, 0, pic.width, waist, -20, 1 - h, pic.width, waist); };
  body(rim ? tint(img, rim) : img); // rim: only the outline, in this color, to stand behind the real one
  for (const [a, c] of [[flash, '#ffffff'], [dim, '#120c1e']]) if (a) { g.globalAlpha = a; body(tint(img, c)); }
  g.restore();
}
const idle = (t, k, calm) => (calm ? {} : { breath: Math.sin(t * 2.6 + k) > 0.2 ? 1 : 0, mood: (t + k * 1.3) % 3.4 < 0.13 ? 'blink' : 'normal' });

// Mossgrin's eyes, in his own art pixels, under row 12.
const EYES = [];
{ const g = sprite(BOSS.id, 'normal').getContext('2d'), { data } = g.getImageData(0, HEAD, SIZE, SIZE), hit = (x, y) => { const i = (y * SIZE + x) * 4; return data[i] > 180 && data[i + 1] > 140 && data[i + 2] < 120; };
  for (const half of [0, 1]) { const xs = [], ys = []; for (let y = 0; y < SIZE; y++) for (let x = half * SIZE / 2; x < (half + 1) * SIZE / 2; x++) if (hit(x, y)) { xs.push(x); ys.push(y); } if (xs.length) { const x = Math.min(...xs), y = Math.min(...ys); EYES.push([x, y, Math.max(...xs) - x + 1, Math.max(...ys) - y + 1]); } } }

// The still part of the title. a, b: its size in art pixels. cx, top: where Mossgrin's head goes. me: where your character stands.
function dusk(a, b, cx, top, idol, me) {
  const [c, g] = make(a, b), BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], px = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const mix = (list, p, x, y) => list[Math.max(0, Math.min(list.length - 1, Math.floor(p * (list.length - 1) + (BAYER[y % 4 * 4 + x % 4] + 0.5) / 16)))];
  const SKY = ['#1a1238', '#2a1a52', '#462468', '#702d74', '#a63a6c', '#d9535a', '#f47f4a', '#ffb258'], sea = b * 0.8, sy = top + 54;
  for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) { const d = Math.hypot(x - cx, (y - sy) * 1.15), warm = Math.max(0, 1 - d / 250) * 0.5; px(x, y, 1, 1, d < 80 ? (d < 74 ? '#ffe9a0' : '#ffd276') : mix(SKY, Math.min(1, y / sea * 0.72 + warm), x, y)); }
  for (const [x, y, w] of [[cx - 210, top + 62, 96], [cx - 190, top + 67, 120], [cx + 84, top + 34, 90], [cx + 60, top + 39, 130], [cx - 140, top + 100, 60], [cx - 170, top + 104, 74], [a * 0.36, 16, 70], [a * 0.33, 20, 110]]) { px(x, y, w, 3, '#8d3570'); px(x + 5, y - 2, w * 0.55 | 0, 2, '#b84a6e'); px(x + 8, y + 3, w * 0.7 | 0, 1, '#6a2a6c'); }
  // Trees as rows of round crowns, each row nearer and darker, with the light catching their tops.
  const trees = (base, tall, seed, fill, lit) => { for (let x = 0; x < a; x++) { let h = 0; for (let n = Math.floor(x / 17) - 2; n < x / 17 + 2; n++) { const r = 12 + rnd(n + seed) * 13, m = n * 17 + rnd(n + seed + 40) * 9, q = r * r - (x - m) ** 2; if (q > 0) h = Math.max(h, Math.sqrt(q) * 0.8 + rnd(n + seed + 9) * tall); } const y = Math.round(base - h); px(x, y, 1, b - y, fill); px(x, y, 1, 2, lit); } };
  const palm = (x, y, h, s, fill) => { for (let n = 0; n < h; n++) px(x + Math.sin(n / h * 1.6) * s * 5, y - n, n > h - 6 ? 2 : 3, 1, fill); const X = x + Math.sin(1.6) * s * 5, Y = y - h; for (const [q, d] of [[-1, 0.2], [1, 0.2], [-1, 0.9], [1, 0.9], [-1, -0.5], [1, -0.5]]) for (let n = 0; n < 19; n++) { const yy = Y + d * n * 0.5 + n * n * 0.034; px(X + q * n, yy, 2, 2, fill); if (n > 2 && n % 2) px(X + q * n, yy + 2, 1, 4 - n / 6, fill); } };
  trees(b - 74, 10, 3, '#8a3468', '#d65a62');
  for (const [dx, dy, f] of [[-2, -2, '#ffd98a'], [2, -2, '#ffd98a'], [0, -3, '#fff0b8'], [0, 0, null]]) g.drawImage(f ? tint(idol, f) : idol, 0, HEAD, SIZE, SIZE, cx - 60 + dx, top + dy, 120, 120); // the sun outlines him
  g.globalAlpha = 0.66; g.drawImage(tint(idol, '#3a1b52'), 0, HEAD, SIZE, SIZE, cx - 60, top, 120, 120); g.globalAlpha = 1;
  trees(b - 58, 14, 21, '#4a2058', '#8a3468'); palm(a - 14, b - 50, 52, -1, '#2c1444'); palm(Math.round(a * 0.38), b - 50, 58, -1, '#2c1444');
  trees(b - 40, 8, 57, '#2c1444', '#54245e');
  // The ledge at the front, and the tiles your character stands on.
  px(0, b - 28, a, 28, '#150b28'); for (let x = 0; x < a; x += 3) px(x, b - 30 - rnd(x) * 3, 3, 5, '#150b28'); for (let x = 0; x < a; x += 9) px(x + rnd(x + 2) * 5, b - 27, 5, 1, '#54245e');
  const tiles = new Sprites(16); for (let n = 0; n < 4; n++) g.drawImage(tiles.block([3, 0, 2, 1][n]), me - 64 + n * 32, b - 48, 32, 32);
  // A dark side for the menu, easing off to the right.
  for (let x = 0; x < 200; x += 4) { g.globalAlpha = 0.78 * (1 - x / 200) ** 1.3; px(x, 0, 4, b, '#120a22'); }
  g.globalAlpha = 1;
  return c;
}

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

  // The title: dusk over the jungle. Mossgrin rises behind the trees with the sun at his back, and your character waits
  // on a pile of tiles in front. Everything has a clear place of its own; only the eyes, leaves and characters move.
  title(hero, wear) {
    const v = this.view, { calm } = v, k = this.grid(), { P, a, b, l } = k, t = calm ? 9 : (performance.now() - this.started) / 1000, low = b - GRID, key = 'dusk';
    const cx = a - 88, me = Math.round(a * 0.545), idol = sprite(BOSS.id, 'normal'), top = 70 + Math.round(low / 2);
    if (!this.homes.has(key)) this.homes.set(key, dusk(a, b, cx, top, idol, me));
    l.drawImage(this.homes.get(key), 0, 0);
    const glow = calm ? 0.8 : 0.62 + 0.38 * Math.sin(t * 1.6); // his eyes smolder
    for (const [x, y, w, h] of EYES) { const X = cx - 60 + x * 3, Y = top + y * 3; l.globalAlpha = 0.28 * glow; l.fillStyle = '#ff7a2a'; l.fillRect(X - 5, Y - 3, w * 3 + 10, h * 3 + 6); l.globalAlpha = 0.6 + 0.4 * glow; l.fillStyle = '#ffd23d'; l.fillRect(X, Y, w * 3, h * 3); l.fillStyle = '#fff6c8'; l.fillRect(X + Math.round(w * 1.5) - 3, Y + 1, 6, h * 3 - 2); }
    l.globalAlpha = 1;
    // Your character, twice the size of anyone else on screen, lit from behind.
    const foot = b - 47, on = calm ? 1 : clamp((t - 0.3) * 2.2), look = idle(t, 0, calm), up = Math.round((1 - spring(on)) * 150), beat = t % 6.5, hop = !calm && t > 2 && beat < 0.42 ? Math.sin(beat / 0.42 * Math.PI) * 2 : 0;
    if (on) {
      const at = { ...look, hop, mood: hop ? 'happy' : look.mood, z: 2, wear };
      actor(l, hero, me + 2, foot - up, { ...at, rim: '#ffb04a' }); actor(l, hero, me, foot - up, at);
    }
    if (!calm) for (let n = 0; n < 7; n++) { const p = (t * 0.05 + rnd(n)) % 1, x = Math.round(rnd(n + 5) * a * 1.15 - p * 120 + Math.sin(p * 18 + n) * 12), y = Math.round(p * (b + 24) - 12); l.fillStyle = n % 2 ? '#ff9a4a' : '#c2406a'; l.fillRect(x, y, 4, 2); l.fillRect(x + 1, y - 1, 2, 4); }
    this.logo(l, 14, 14, t, 2); this.show(P);
  }
  // Letters drop in one by one, then a glint runs across them now and then.
  logo(l, x, y, t, z) {
    this.letters ||= ['STACK', 'ATTACK'].map((w, r) => [...w].map((ch, n) => letterTile(ch, PALETTE[[0, 2, 3, 1, 0, 2, 1, 3, 2, 0, 1][n + r * 5]])));
    let n = 0; const calm = this.view.calm;
    this.letters.forEach((row, r) => row.forEach((c, i) => {
      const f = calm ? 1 : spring((t - 0.05 * n) / 0.45), hop = !calm && Math.sin(t * 2 - n * 0.5) > 0.93 ? -z : 0, X = x + (i * 21 + (r ? 0 : 6)) * z, Y = Math.round(y + r * 23 * z - (1 - f) * 90 * z + hop); n++;
      if (f <= 0 && t < 0.05 * n) return;
      l.drawImage(c, X, Y, 20 * z, 21 * z); const shine = (t * 70 * z) % (520 * z) - (i * 21 + r * 12) * z; if (!calm && shine > 0 && shine < 16 * z) { l.globalAlpha = 0.6; l.fillStyle = '#ffffff'; l.fillRect(Math.round(X + shine), Y + z, 3 * z, 18 * z); l.globalAlpha = 1; }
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
