// The small moving picture shown when a character finishes Story. The pictures are in the theme's endings.js.
import { who } from '../shared/roster.js';
import { ART } from '../themes/art.js';
import { ACTIVE } from '../themes/index.js';
import { paintBackdrop } from './backdrop.js';
import { sprite, walker } from './characters.js';
import { Pixels, toCanvas } from './pixels.js';

const { ENDINGS, STAGE, FLOOR } = ART[ACTIVE];
export const endingOf = (id) => ENDINGS[id];
const kept = new Map();
const once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };

// g is a canvas three times the size of STAGE. t: seconds since it opened, 0 to hold still.
export function paintEnding(g, id, t, wear) {
  const [W, H] = STAGE, e = ENDINGS[id], Z = g.canvas.width / W, px = Math.round;
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
  g.drawImage(once(`home|${id}`, () => { const c = document.createElement('canvas'); c.width = W * Z; c.height = H * Z; paintBackdrop(c.getContext('2d'), W * Z, H * Z, who(id).theme, { P: Z }); return c; }), 0, 0);
  g.setTransform(Z, 0, 0, Z, 0, 0);
  const put = (art, x, foot, turned) => { g.save(); g.translate(px(x), px(foot)); if (turned) g.scale(-1, 1); g.drawImage(art, -20, -art.height); g.restore(); };
  const s = {
    t,
    rect: (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(px(x), px(y), px(w), px(h)); },
    art: (name, height, paint, x, y) => g.drawImage(once(`${id}|${name}`, () => { const p = new Pixels(height); paint(p); return toCanvas(p); }), px(x), px(y)),
    sprite: (who, mood, x, foot, turned) => put(sprite(who, mood), x, foot, turned),
  };
  e.back(s);
  const up = e.hop ? Math.abs(Math.sin(t * 5)) * 7 : 0, mood = e.mood === 'normal' && t % 3.4 > 3.27 ? 'blink' : e.mood;
  if (!e.up) s.rect(e.at - 13 + up / 2, FLOOR - 1, 26 - up, 3, '#00000050');
  put(walker(id, 0, mood, wear), e.at, FLOOR + 1 - up - (e.up || 0));
  e.front(s);
}
