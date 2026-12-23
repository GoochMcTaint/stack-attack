// How each collectible is drawn. paint(p, a, tall) gets the sprite's pixels and that character's anchors
// (see ANCHORS in the theme), so one drawing fits everybody. Clothes go on under the head, the rest on top.
// sleeve: colors for the tops of the arms when the whole body is showing.
import { Pixels, SIZE, oval, rect, tube, join, cut, both } from './pixels.js';
import { ITEMS } from '../shared/items.js';

const TEE = ['#f4f1e8', '#cbc5b6', '#ffffff'], RED = ['#d8362a', '#9c1f22', '#ff7560'];

const DRAW = {
  shades: { paint(p, { eyes }) {
    const y = eyes[0][1], xs = eyes.map((e) => e[0]);
    if (xs.length > 1) p.part(rect(xs[0] + 4, y - 2, xs[1] - xs[0] - 7, 1), ['#4a4360'], { shade: false });
    else p.part(rect(xs[0] - 11, y - 2, 8, 1), ['#4a4360'], { shade: false });
    for (const x of xs) {
      p.part(join(rect(x - 4, y - 3, 9, 5), rect(x - 3, y + 2, 7, 1)), ['#2b2740', '#17131f', '#2b2740']);
      p.stamp(x - 2, y - 2, ['.ww', 'ww.', 'w..'], { w: '#8f86b8' });
    }
  } },
  redcap: { paint(p, { head, hat }) {
    const { x, y, w, h = 7 } = hat || head, half = w / 2 + 1.5, base = y + 3, cx = x - 0.5;
    // Resting on raised eyes leaves a hole over the skull: show the inside of the cap there.
    if (hat) for (let j = base + 1; j < base + 7; j++) for (let i = Math.round(cx - half + 5); i <= cx + half - 5; i++) if (!p.get(i, j)) p.set(i, j, '#5f1218');
    p.part(both(oval(cx, base, half, h), rect(-20, base - 9, 80, 10)), RED);
    p.stamp(Math.round(cx), base - h, ['l', 'd', 'd', 'd', 'd'].slice(0, h - 2), { l: RED[2], d: RED[1] });
    p.part(join(rect(Math.round(cx), base, Math.round(half + 6), 2), rect(Math.round(cx) + 2, base + 2, Math.round(half + 3), 1)), ['#b92a26', '#8a1a1e', '#e8503f']);
  } },
  plaintee: { under: true, sleeve: TEE, paint(p, a, tall) {
    const shirt = cut(both(oval(19.5, 41, 12.2, 10.2), rect(0, 20, 40, tall ? 29 : 40)), oval(19.5, 31.5, 5, 2.8));
    p.part(shirt, TEE);
    p.stamp(12, 37, ['s', 's', 's'], { s: TEE[1] }); p.stamp(27, 37, ['s', 's', 's'], { s: TEE[1] });
  } },
};
export const WARDROBE = Object.fromEntries(ITEMS.map((k) => [k.id, { ...k, ...DRAW[k.id] }]));

// The item on its own, cropped to a small square picture.
export function itemIcon(id) {
  const p = new Pixels(60), it = WARDROBE[id];
  it.paint(p, { head: { x: 18, y: 16, w: 18 }, eyes: [[12, 20], [27, 20]], neck: { x: 20, y: 32, w: 18 } }, true);
  if (it.sleeve) for (const [x, s] of [[9, -5], [30, 5]]) p.part(tube(2.4, [x, 36], [x + s, 40]), it.sleeve);
  let x0 = 99, y0 = 99, x1 = 0, y1 = 0;
  p.p.forEach((c, i) => { if (c) { const x = i % SIZE, y = Math.floor(i / SIZE); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } });
  const n = 38, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n;
  const ox = Math.round((n - (x1 - x0 + 1)) / 2) - x0, oy = Math.round((n - (y1 - y0 + 1)) / 2) - y0;
  p.p.forEach((color, i) => { if (color) { g.fillStyle = color; g.fillRect(i % SIZE + ox, Math.floor(i / SIZE) + oy, 1, 1); } });
  return c;
}
