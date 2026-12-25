import { canPlay } from '../shared/roster.js';
import { cleanWear } from '../shared/items.js';
import { cleanPicture } from '../shared/pictures.js';

// How a player appears to the other one. Comes from outside, so everything is checked: null without a real character.
export function cleanLook(v) {
  if (!canPlay(v?.char)) return null;
  return { char: v.char, wear: cleanWear(v.wear), pic: cleanPicture(v.pic, `pic-${v.char}`), rank: Math.max(0, Math.min(2999, Math.floor(+v.rank) || 0)) };
}
