// Turns a theme's play mats into pictures. The designs are in the theme's mats.js.
import { who } from '../shared/roster.js';
import { ART } from '../themes/art.js';
import { ACTIVE } from '../themes/index.js';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const blend = (a, b, f) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * f)).join(',')})`; };
const kept = new Map();
export function paintMat(id, H) {
  const key = `${id}|${H}`; if (kept.has(key)) return kept.get(key);
  const W = 128, { frame: [lite, dark], well: [deep, alt] } = who(id).theme, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
  const r = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  const disc = (x, y, R, f) => { for (let j = -Math.ceil(R); j <= R; j++) { const w = Math.sqrt(Math.max(0, R * R - j * j)); if (w > 0) r(x - w, y + j, w * 2, 1, f); } };
  r(0, 0, W, H, deep);
  ART[ACTIVE].MATS[id]({ W, H, r, disc, mix: (f, q) => blend(deep, f, q), c: { deep, low: blend(alt, dark, 0.2), mid: blend(alt, dark, 0.48), high: blend(alt, lite, 0.42) } });
  // Faint lanes, one for each column, and a sewn edge.
  g.fillStyle = '#00000024'; for (let x = 0; x < 8; x += 2) g.fillRect(x * 16, 0, 16, H);
  g.fillStyle = blend(deep, lite, 0.5); for (let x = 5; x < W - 5; x += 6) { g.fillRect(x, 3, 3, 1); g.fillRect(x, H - 4, 3, 1); } for (let y = 5; y < H - 5; y += 6) { g.fillRect(3, y, 1, 3); g.fillRect(W - 4, y, 1, 3); }
  kept.set(key, c); return c;
}
