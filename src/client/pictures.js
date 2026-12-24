// Profile pictures, 40 x 40. The list and what earns each one is in src/shared/pictures.js.
import { PICTURES } from '../shared/pictures.js';
import { who } from '../shared/roster.js';
import { POWERS } from '../core/config.js';
import { METALS } from '../shared/rank.js';
import { sprite } from './characters.js';
import { HEAD, SIZE } from './pixels.js';
import { drawBlock, Sprites } from './blocks.js';
import { pixelPower, pixelRank, pixelStar } from './icons.js';

const kept = {};
export function pictureArt(id) {
  if (kept[id]) return kept[id];
  const { face, back } = PICTURES.find((p) => p.id === id) || PICTURES[0], [kind, arg] = face, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = SIZE; g.imageSmoothingEnabled = false;
  const [lite, dark] = back || who(arg).theme.frame;
  g.fillStyle = lite; g.fillRect(0, 0, SIZE, SIZE); g.fillStyle = dark; for (let y = 0; y < SIZE; y += 2) { const x = SIZE - Math.round(y * 0.7); g.fillRect(x, y, SIZE, 2); } // two tones, split on a slant
  const put = (img, z, skip = 0) => { const w = img.width * z, h = (img.height - skip) * z; g.drawImage(img, 0, skip, img.width, img.height - skip, Math.round((SIZE - w) / 2), Math.round((SIZE - h) / 2), w, h); };
  if (kind === 'hero') put(sprite(arg, 'normal'), 1, HEAD);
  if (kind === 'tile') put(drawBlock(arg, 'happy'), 2);
  if (kind === 'stone') put(new Sprites(16).stone(2, 2), 1);
  if (kind === 'power') put(pixelPower(POWERS.indexOf(arg)), 1.4);
  if (kind === 'star') put(pixelStar(true), 3);
  if (kind === 'rank') put(pixelRank(METALS.indexOf(arg)), 1.5);
  return (kept[id] = c);
}
