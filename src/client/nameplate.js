// A character's name as a logo, with what kind of animal they are on a ribbon underneath. Built from small pixels, so it can be
// scaled up by whole numbers. How each name looks is in the theme's names.js; the letters are here.
import { who } from '../shared/roster.js';
import { ART } from '../themes/art.js';
import { ACTIVE } from '../themes/index.js';

const INK = '#1e1728';
const S = { // 10 x 10, one hex number of ten bits to a row, left to right
  A: ['0fc', '1fe', '3cf', '387', '387', '3ff', '3ff', '387', '387', '387'], B: ['3fc', '3fe', '387', '387', '3fe', '3fe', '387', '387', '3ff', '3fe'], D: ['3f8', '3fe', '38f', '387', '387', '387', '387', '38f', '3fe', '3f8'],
  E: ['3ff', '3ff', '380', '380', '3fc', '3fc', '380', '380', '3ff', '3ff'], G: ['1fe', '3ff', '387', '380', '39f', '39f', '387', '387', '3ff', '1fe'], I: ['3ff', '3ff', '078', '078', '078', '078', '078', '078', '3ff', '3ff'],
  J: ['07f', '07f', '01e', '01e', '01e', '01e', '39e', '39e', '3fe', '1fc'], M: ['303', '387', '3cf', '3ff', '3ff', '3b7', '387', '387', '387', '387'], N: ['387', '3c7', '3e7', '3f7', '3ff', '3bf', '39f', '38f', '387', '387'],
  O: ['1fe', '3ff', '387', '387', '387', '387', '387', '387', '3ff', '1fe'], P: ['3fe', '3ff', '387', '387', '3ff', '3fe', '380', '380', '380', '380'], R: ['3fe', '3ff', '387', '387', '3ff', '3fe', '39c', '38e', '387', '387'],
  S: ['1fe', '3ff', '387', '380', '3fe', '1ff', '007', '387', '3ff', '1fe'], T: ['3ff', '3ff', '3ff', '078', '078', '078', '078', '078', '078', '078'], U: ['387', '387', '387', '387', '387', '387', '387', '387', '3ff', '1fe'],
  X: ['387', '387', '1ce', '0fc', '078', '078', '0fc', '1ce', '387', '387'], Z: ['3ff', '3ff', '00f', '01e', '03c', '078', '0f0', '1e0', '3ff', '3ff'],
};
const LETTER = Object.fromEntries(Object.entries(S).map(([k, rows]) => [k, rows.map((h) => parseInt(h, 16))]));
const TINY = { // 5 x 5, a digit from 0 to 31 (base 32) to a row
  A: 'ehvhh', B: 'uhuhu', C: 'fgggf', D: 'uhhhu', E: 'vgugv', F: 'vgugg', G: 'fgjhf', H: 'hhvhh', I: 'v444v', J: '7222c', K: 'hisih', L: 'ggggv', M: 'hrlhh', N: 'hpljh', O: 'ehhhe', P: 'uhugg', Q: 'ehlid', R: 'uhuih', S: 'fge1u', T: 'v4444', U: 'hhhhe', V: 'hhha4', W: 'hhlla', X: 'ha4ah', Y: 'ha444', Z: 'v248v',
};
export const lettered = (name, animal) => [...name.toUpperCase()].every((c) => LETTER[c]) && [...animal.toUpperCase()].every((c) => c === ' ' || TINY[c]);

const kept = new Map();
export function nameplate(id) {
  if (kept.has(id)) return kept.get(id);
  const { name, animal } = who(id), text = [...name.toUpperCase()], n = text.length, look = ART[ACTIVE].NAMES[id], deep = look.deep || 2, step = 11, wide = n * step - 1, kind = [...animal.toUpperCase()];
  const tiny = kind.length * 6 - 1, band = tiny + 8, W = Math.max(wide, band) + 16, top = 9, base = top + 10 + 4 + deep + 1, H = base + 10, left = Math.floor((W - wide) / 2), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
  const px = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(Math.round(x), Math.round(y), w, h); }, at = (i) => i * step;
  // The ribbon goes behind the letters, tails and all.
  const bx = Math.floor((W - band) / 2), by = base - 1, [cloth, thread] = look.ribbon;
  for (const side of [0, 1]) { const x = side ? bx + band - 3 : bx - 5; px(x - 1, by + 1, 10, 9, INK); px(x, by + 2, 8, 7, cloth); px(x, by + 2, 8, 7, '#00000055'); px(side ? x + 6 : x - 1, by + 4, 3, 3, INK); }
  px(bx - 1, by - 1, band + 2, 11, INK); px(bx, by, band, 9, cloth); px(bx, by, band, 1, '#ffffff38'); px(bx, by + 8, band, 1, '#00000040');
  kind.forEach((ch, i) => { if (ch !== ' ') [...TINY[ch]].forEach((d, y) => { const v = parseInt(d, 32); for (let x = 0; x < 5; x++) if (v >> (4 - x) & 1) px(bx + 4 + i * 6 + x, by + 2 + y, 1, 1, thread); }); });
  // The letters: outline, side, face.
  const cells = []; text.forEach((ch, i) => { const dy = look.dy(i, n); LETTER[ch].forEach((row, y) => { for (let x = 0; x < 10; x++) if (row >> (9 - x) & 1) { const f = look.fill(x, y, i, n, at(i) + x); cells.push([left + at(i) + x, top + y + dy, f]); } }); });
  for (const [x, y] of cells) px(x - 1, y - 1, 3, 3 + deep, INK); for (const [x, y] of cells) px(x, y + 1, 1, deep, look.edge); for (const [x, y, f] of cells) px(x, y, 1, 1, f || INK);
  look.extra?.((x, y, w, h, f) => px(left + x, top + y, w, h, f), wide, at);
  kept.set(id, c); return c;
}
// Draws one centered on x with its foot at y, as large as fits in w by h. dpr keeps its pixels whole.
export function drawPlate(g, id, x, y, w, h, dpr) {
  const c = nameplate(id), z = Math.max(1, Math.floor(Math.min(w / c.width, h / c.height) * dpr)) / dpr, snap = (q) => Math.round(q * dpr) / dpr, smooth = g.imageSmoothingEnabled;
  g.imageSmoothingEnabled = false; g.drawImage(c, snap(x - c.width * z / 2), snap(y - c.height * z), c.width * z, c.height * z); g.imageSmoothingEnabled = smooth; return c.height * z;
}
