// Turns a theme's scenery into pixel art: hard edges, a dithered sky and a lit top edge on every shape.
import { ART } from '../themes/art.js';
import { ACTIVE } from '../themes/index.js';
import { oval } from './sprites.js';

const { SCENES, FOREGROUND, TITLE, PATH, WALL } = ART[ACTIVE];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const FINE = 5; // shapes are drawn this much larger, then sampled at single points: no blended edges
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// Size of one art pixel on a screen this big.
export const pixelSize = (W, H) => Math.max(3, Math.min(6, Math.round(Math.max(W, H) / 290)));

// Draws shapes (in CSS pixels) and returns them as a small canvas, one pixel per art pixel.
// sky: colors from top to bottom behind the shapes; without it, the rest stays see-through.
function pixelate(W, H, P, paint, sky = null) {
  const w = Math.ceil(W / P), h = Math.ceil(H / P), big = canvas(w * FINE, h * FINE), b = big.getContext('2d');
  b.scale(FINE / P, FINE / P);
  paint(b);
  const small = canvas(w, h), s = small.getContext('2d', { willReadFrequently: true });
  s.imageSmoothingEnabled = false; s.drawImage(big, 0, 0, w, h);
  const img = s.getImageData(0, 0, w, h), d = img.data, src = new Uint32Array(new Uint8ClampedArray(d).buffer), stops = sky?.map(rgb), solid = (i) => d[i * 4 + 3] > 250;
  const kept = new Uint8Array(w * h); // see-through paint (halos, sunbeams) is dithered over the sky
  for (let i = 0; i < w * h; i++) kept[i] = solid(i) ? 1 : d[i * 4 + 3] / 255 > BAYER[(Math.floor(i / w) % 4) * 4 + i % w % 4] ? 2 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4, dot = BAYER[(y % 4) * 4 + x % 4];
    if (!kept[i]) { // sky: a few flat bands with dithered seams
      if (!stops) { d[o + 3] = 0; continue; }
      const f = Math.min(0.999, y / (h * 0.74)) * (stops.length - 1), k = Math.floor(f), n = 5, v = (f - k) * n, q = (Math.floor(v) + (v % 1 > dot ? 1 : 0)) / n;
      for (let c = 0; c < 3; c++) d[o + c] = stops[k][c] + (stops[k + 1][c] - stops[k][c]) * q;
    } else if (kept[i] === 1) {
      const above = y && src[i - w], below = y < h - 1 ? src[i + w] : src[i], grain = ((x * 73 + y * 151 + ((x * y) % 7) * 31) % 97) < 3;
      const m = above !== src[i] ? 1.13 : below !== src[i] ? 0.84 : grain ? 0.93 : 1;
      if (m !== 1) for (let c = 0; c < 3; c++) d[o + c] = Math.min(255, d[o + c] * m + (m > 1 ? 8 : 0));
    }
    d[o + 3] = 255;
  }
  s.putImageData(img, 0, 0);
  return small;
}
const sun = (b, W, H, u, look) => { oval(b, W * 0.76, H * 0.24, u * 11, u * 11, look.sun + '70'); oval(b, W * 0.76, H * 0.24, u * 8, u * 8, look.sun); };

// g is scaled in CSS pixels. P: art pixel size; pass the screen's so boards and scenery match.
export function paintBackdrop(g, W, H, look, { leaves = true, P = pixelSize(W, H), title = false } = {}) {
  const u = Math.max(W, H) / 100;
  const small = pixelate(W, H, P, (b) => {
    if (title) TITLE.paint(b, W, H, u);
    else { sun(b, W, H, u, look); SCENES[look.kind](b, W, H, u, look); }
    if (leaves) FOREGROUND(b, W, H, look);
  }, look.sky);
  g.save(); g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, small.width * P, small.height * P); g.restore();
}

// The adventure path: one still picture and strips that scroll over it. y: the line feet stand on.
export function paintPath(W, H, look, y) {
  const P = pixelSize(W, H), u = Math.max(W, H) / 100, span = Math.ceil(W * 1.25 / P) * P;
  return {
    P, span,
    far: pixelate(W, H, P, (b) => { sun(b, W, H, u, look); PATH.far(b, W, H, u, look, y); }, look.sky),
    layers: PATH.layers.map((l) => ({ ...l, art: pixelate(span, H, P, (b) => { for (const k of [-1, 0, 1]) { b.save(); b.translate(k * span, 0); l.paint(b, span, H, u, look, y); b.restore(); } }) })),
  };
}

// One 32 x 32 repeat of the Powers page wall: four stone panels, two with a leaf pressed into them.
export function wallTile() {
  const c = canvas(32, 32), g = c.getContext('2d'), [base, groove, lit, print] = WALL;
  for (const [x, y] of [[0, 0], [16, 0], [0, 16], [16, 16]]) {
    g.fillStyle = groove; g.fillRect(x, y, 16, 16); g.fillStyle = base; g.fillRect(x + 1, y + 1, 14, 14); g.fillStyle = lit; g.fillRect(x + 1, y + 1, 14, 1); g.fillRect(x + 1, y + 1, 1, 14);
    if (x === y) { g.fillStyle = print; ['......##', '....####', '..#####.', '..####..', '.####...', '.##.....', '#.......'].forEach((r, j) => [...r].forEach((k, i) => k === '#' && g.fillRect(x + 4 + i, y + 5 + j, 1, 1))); }
  }
  return c;
}
export const titleLook = TITLE;
