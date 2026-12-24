// Turns the active theme's block art into bitmaps at the size the board needs.
import { ART } from '../themes/art.js';
import { ACTIVE } from '../themes/index.js';
import { pixelPower } from './icons.js';

const { FACES, STONE } = ART[ACTIVE];
export const PALETTE = ART[ACTIVE].PALETTE;
export const TILE = 16;
const INK = '#1e1728';

function art(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); paint((x, y, W, H, f) => { g.fillStyle = f; g.fillRect(x, y, W, H); }, g);
  return c;
}
// A raised tile with clipped corners, a lit top edge and a thicker lower lip.
function tile(r, w, h, base, dark, light) {
  r(1, 0, w - 2, h, dark); r(0, 1, w, h - 2, dark);
  r(1, 1, w - 2, h - 3, base); r(2, 1, w - 4, 1, light); r(1, 2, 1, h - 6, light);
}
const stamp = (r, x, y, rows, key) => rows.forEach((row, j) => [...row].forEach((k, i) => { if (key[k]) r(x + i, y + j, 1, 1, key[k]); }));
const face = (c, mood) => FACES[c].face.map((row, i) => FACES[c][mood]?.[i] || row);

// Colorblind: one gray tile for all four, and faces in shades of gray.
const GRAY = { base: '#a3a3a8', dark: '#5c5c64', light: '#d2d2d6' };
const toGray = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), v = Math.round(r * 0.3 + g * 0.55 + b * 0.15); return `rgb(${v},${v},${v})`; };
const drawGray = (c, mood) => art(TILE, TILE, (r) => {
  tile(r, TILE, TILE, GRAY.base, GRAY.dark, GRAY.light);
  stamp(r, 1, 2, face(c, mood), Object.fromEntries(Object.entries(FACES[c].key).map(([k, v]) => [k, toGray(v)])));
});
export const drawBlock = (c, mood) => art(TILE, TILE, (r) => {
  const p = PALETTE[c];
  if (mood === 'happy') tile(r, TILE, TILE, p.light, p.base, '#fffbe8'); else tile(r, TILE, TILE, p.base, p.dark, p.light);
  stamp(r, 1, 2, face(c, mood), FACES[c].key);
});
const ICONS = [ // 10 x 10, same order as POWERS in config.js
  ['....kk....', '..k.kk.k..', '...kkkk...', 'kk..kk..kk', '.kkkkkkkk.', '.kkkkkkkk.', 'kk..kk..kk', '...kkkk...', '..k.kk.k..', '....kk....'],
  ['......kk.o', '.....k..oy', '...kkkk..o', '..kkkkkk..', '.kwwkkkkk.', '.kwkkkkkk.', '.kkkkkkkk.', '.kkkkkkkk.', '..kkkkkk..', '...kkkk...'],
  ['...kkkk.k.', '..kkkkkkk.', '.kk...kkk.', '.k...kkkk.', '..........', '..........', '.kkkk...k.', '.kkk...kk.', '.kkkkkkk..', '.k.kkkk...'],
  ['....kk....', '...kkkk...', '..kkkkkk..', '.kkk..kkk.', '.kk.kk.kk.', '...kkkk...', '..kkkkkk..', '.kkk..kkk.', '.kk....kk.', '..........'],
  ['.....kk...', '.kk..k....', 'kkkkkk....', '.kk.kk.kk.', '....kkkkkk', '.kk.kk.kk.', 'kkkkk.....', '.kk.kk....', '.....kk...', '......k...'],
  ['...kkkk...', '.kk..kkkk.', '.k...kkkk.', 'k....kkkkk', 'k....kkkkk', 'k....kkkkk', 'k....kkkkk', '.k...kkkk.', '.kk..kkkk.', '...kkkk...'],
  ['.....kkkk.', '....kwwkkk', '....kwkkkk', '....kkkkkk', '....kkkkkk', '.....kkkk.', 'k.........', '...k......', '.k........', '..........'],
  ['.gggggggg.', 'gggggkgggg', 'gkkkgkkkkg', 'gkokgkkokg', 'gkkkggkkkg', 'ggggggkggg', 'gkkkkkkkkg', 'gkwkwkwkkg', 'gggggggggg', '.gggggggg.'],
];
const drawPower = (kind) => art(TILE, TILE, (r) => { // black and white on purpose: it should never look like it matches a block
  tile(r, TILE, TILE, '#2a2838', '#0f0e16', '#57536e');
  r(3, 2, 10, 11, '#fffdf6'); r(2, 3, 12, 9, '#fffdf6');
  stamp(r, 3, 2 + (kind === 3 ? 1 : 0), ICONS[kind], { k: INK, w: '#b9b3cc', o: '#ff5a2a', y: '#ffc93d', g: '#8a93a0' });
});
// Petrified: a crust of stone with the block still showing through the middle, so its color can be read.
const drawRock = (c) => art(TILE, TILE, (r, g) => {
  g.drawImage(c >= 10 ? drawPower(c - 10) : drawBlock(c, 'scared'), 0, 0);
  const [base, shade, light, crack] = STONE, far = (x, y) => Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) if (far(x, y) > 5.6 || Math.abs(x - 7.5) + Math.abs(y - 7.5) > 10 - (x + y) % 2 || (x * 7 + y * 11) % 17 === 0) r(x, y, 1, 1, (x * 3 + y * 7) % 11 === 0 ? crack : base);
  r(0, 0, TILE, 1, light); r(0, 0, 1, TILE, light); r(0, TILE - 2, TILE, 2, shade); r(TILE - 1, 0, 1, TILE, shade);
  for (const [x, y] of [[11, 1], [12, 2], [11, 3], [12, 4], [3, 14], [4, 13], [3, 12], [1, 6], [2, 7]]) r(x, y, 1, 1, '#3c434f');
});
const drawStone = (w, h) => art(w * TILE, h * TILE, (r) => {
  const W = w * TILE, H = h * TILE, [base, shade, light, crack] = STONE;
  tile(r, W, H, base, shade, light);
  for (let k = 0; k < w * h * 3; k++) r(3 + (k * 29) % (W - 7), 3 + (k * 17) % (H - 8), 2, 1, k % 2 ? light : crack); // grit
  if (w > 1) { for (const x of [2, W - 4]) for (const y of [3, H - 6]) { r(x, y, 2, 2, shade); r(x, y, 1, 1, light); } }
  if (w < 3) return;
  const cx = W / 2, cy = Math.floor(H / 2) - 1;
  for (const [x, y] of [[Math.round(W * 0.2), 1], [Math.round(W * 0.8), H - 9]]) [[0, 0], [1, 1], [1, 2], [2, 3], [1, 4], [1, 5]].forEach(([a, b]) => r(x + a, y + b, 1, 1, shade));
  // a grumpy totem face
  r(cx - 9, cy - 6, 18, 12, crack); r(cx - 8, cy - 5, 16, 10, '#848d9b');
  for (const s of [0, 1]) {
    const x = (v, n) => (s ? cx + v : cx - v - n);
    r(x(2, 5), cy - 2, 5, 3, '#eef1f5'); r(x(2, 2), cy - 2, 2, 3, '#22262e');
    r(x(5, 3), cy - 5, 3, 1, '#3c434f'); r(x(3, 3), cy - 4, 3, 1, '#3c434f'); r(x(1, 3), cy - 3, 3, 1, '#3c434f');
    r(x(3, 2), cy + 4, 2, 1, '#3c434f');
  }
  r(cx - 3, cy + 3, 6, 1, '#3c434f');
});

// Each sprite once per size. Art pixels are first enlarged to whole blocks past the size needed, then
// brought down: every pixel of the art comes out the same width, with crisp edges, at any board size.
export class Sprites {
  constructor(px) { this.px = px; this.cache = new Map(); }
  make(key, w, h, draw) {
    let c = this.cache.get(key);
    if (!c) {
      const small = draw(), W = Math.round(w * this.px), H = Math.round(h * this.px), z = Math.ceil(W / small.width);
      const big = document.createElement('canvas'); big.width = small.width * z; big.height = small.height * z;
      const b = big.getContext('2d'); b.imageSmoothingEnabled = false; b.drawImage(small, 0, 0, big.width, big.height);
      c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, W, H);
      this.cache.set(key, c);
    }
    return c;
  }
  block(color, scared) { return color >= 10 ? this.make(`p${color}`, 1, 1, () => drawPower(color - 10)) : this.make(`b${color}${scared}`, 1, 1, () => drawBlock(color, scared ? 'scared' : 'normal')); }
  gray(color, mood) { return color >= 10 ? this.block(color) : this.make(`g${color}${mood}`, 1, 1, () => drawGray(color, mood)); }
  happy(color) { return this.make(`h${color}`, 1, 1, () => drawBlock(color, 'happy')); }
  rock(color) { return this.make(`r${color}`, 1, 1, () => drawRock(color)); }
  stone(w, h) { return this.make(`s${w}x${h}`, w, h, () => drawStone(w, h)); }
  icon(kind) { return this.make(`i${kind}`, 1, 1, () => pixelPower(kind)); } // the detailed one, for large sizes
}
