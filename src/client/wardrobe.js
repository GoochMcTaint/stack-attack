// How each collectible is drawn. paint(p, a, tall) gets the sprite's pixels and that character's anchors
// (see ANCHORS in the theme), so one drawing fits everybody. Clothes go on under the head, the rest on top.
// behind(p, a, tall) goes on before the body, for things worn on the back.
// sleeve, legs: colors for the arms and legs when the whole body is showing; long: sleeves down to the hands.
import { Pixels, SIZE, HEAD, INK, oval, rect, poly, tube, join, cut, both } from './pixels.js';
import { ITEMS } from '../shared/items.js';

const TEE = ['#f4f1e8', '#cbc5b6', '#ffffff'], RED = ['#d8362a', '#9c1f22', '#ff7560'];

const DENIM = ['#3f6fb5', '#284a80', '#6d9ade'], BLACK = ['#34304a', '#1f1b2e', '#56506f'], STEEL = ['#a9b4c4', '#6e7a8d', '#dde5ee'], GOLD = ['#e8b23c', '#a8741a', '#ffe08a'];
const flat = { outline: null, shade: false };

// Where a hat sits: middle, half its width, and the row its rim is on.
function seat({ head, hat }) { const { x, y, w } = hat || head; return { cx: Math.round(x - 0.5), half: Math.round(w / 2 + 1.5), base: y + 3 }; }
// Resting on raised eyes leaves a hole over the skull: show the inside of the hat there.
function lining(p, a, color) {
  if (!a.hat) return;
  const { cx, half, base } = seat(a);
  for (let j = base + 1; j < base + 7; j++) for (let i = cx - half + 5; i <= cx + half - 5; i++) if (!p.get(i, j)) p.set(i, j, color);
}
// The body from the neck down, and to the hem when the whole figure is showing.
const torso = (hem) => cut(both(oval(19.5, 41, 12.2, 10.2), rect(0, 20, 40, hem - 20)), oval(19.5, 31.5, 5, 2.8));

const DRAW = {
  // ---- eyewear ----
  glasses: { paint(p, { eyes }) {
    const y = eyes[0][1], xs = eyes.map((e) => e[0]), frame = '#c2502c';
    p.part(xs.length > 1 ? rect(xs[0] + 5, y - 1, xs[1] - xs[0] - 9, 1) : rect(xs[0] - 12, y - 1, 7, 1), [frame], { shade: false });
    for (const x of xs) { p.part(cut(oval(x, y, 5.2, 5.2), oval(x, y, 3.8, 3.8)), [frame], flat); p.stamp(x - 4, y - 4, ['.ll', 'l..', 'l..'], { l: '#ff9468' }); p.stamp(x + 2, y - 2, ['w'], { w: '#ffffff' }); }
  } },
  shades: { paint(p, { eyes }) {
    const y = eyes[0][1], xs = eyes.map((e) => e[0]);
    if (xs.length > 1) p.part(rect(xs[0] + 4, y - 2, xs[1] - xs[0] - 7, 1), ['#4a4360'], { shade: false });
    else p.part(rect(xs[0] - 11, y - 2, 8, 1), ['#4a4360'], { shade: false });
    for (const x of xs) {
      p.part(join(rect(x - 4, y - 3, 9, 5), rect(x - 3, y + 2, 7, 1)), ['#2b2740', '#17131f', '#2b2740']);
      p.stamp(x - 2, y - 2, ['.ww', 'ww.', 'w..'], { w: '#8f86b8' });
    }
  } },
  eyepatch: { paint(p, { eyes }) {
    const [x, y] = eyes.at(-1), strap = tube(0.6, ...(eyes.length > 1 ? [[x + 14, y + 2]] : []), [x, y - 3], [x - 28, y - 9]);
    if (p.bare) p.part(both(strap, rect(4, 0, 32, 40)), ['#4a4360'], flat); else p.paint(strap, '#17131f');
    p.part(join(rect(x - 4, y - 4, 9, 5), oval(x, y + 1, 4, 4)), ['#2f2a44', '#17131f', '#5a5378']);
  } },
  roboteye: { paint(p, { eyes }) {
    const [x, y] = eyes.at(-1);
    p.part(rect(x + 3, y - 2, 6, 5), STEEL); p.part(oval(x, y, 5.2, 5.2), STEEL);
    p.part(oval(x, y, 3.3, 3.3), ['#3a0d14'], flat); p.part(oval(x, y, 2.2, 2.2), ['#ff3b2e'], flat); p.stamp(x - 1, y - 1, ['wy', 'y.'], { w: '#ffffff', y: '#ffb09a' });
    for (const [a, b] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) p.set(x + a, y + b, '#4d586a');
  } },
  evileyes: { paint(p, { eyes }) {
    const two = eyes.length > 1;
    eyes.forEach(([x, y], i) => {
      const s = two && i === 1 ? -1 : 1, q = (a) => x + a * s; // slanting down toward the nose
      p.part(poly([q(-5), y - 3], [q(4), y - 1], [q(5), y + 3], [q(0), y + 5], [q(-5), y + 2]), ['#2a0b14'], { shade: false });
      p.part(poly([q(-4), y - 2], [q(4), y + 1], [q(3), y + 3], [q(-1), y + 3], [q(-4), y + 1]), ['#ff3a22'], flat);
      p.part(rect(x - 1, y, 3, 2), ['#ffd23d'], flat); p.part(rect(x, y - 1, 1, 4), ['#2a0b14'], flat);
      p.part(tube(0.8, [q(-6), y - 5], [q(5), y - 1]), [INK], flat);
    });
  } },

  // ---- hats ----
  redcap: { paint(p, a) {
    const { cx, half, base } = seat(a);
    lining(p, a, '#5f1218');
    p.part(both(oval(cx, base, half, 7), rect(-20, base - 9, 80, 10)), RED);
    p.stamp(cx, base - 7, ['l', 'd', 'd', 'd', 'd'], { l: RED[2], d: RED[1] });
    p.part(join(rect(cx, base, half + 6, 2), rect(cx + 2, base + 2, half + 3, 1)), ['#b92a26', '#8a1a1e', '#e8503f']);
  } },
  tophat: { paint(p, a) {
    const { cx, half, base } = seat(a), w = Math.max(6, Math.round(half * 0.66));
    lining(p, a, '#15121f');
    p.part(poly([cx - w - 1, base - 12], [cx + w + 1, base - 12], [cx + w, base - 1], [cx - w, base - 1]), BLACK);
    p.part(rect(cx - w, base - 4, w * 2 + 1, 3), ['#c2342c', '#8a1f22', '#ef5f4d'], { outline: null });
    p.part(join(rect(cx - half - 2, base - 1, half * 2 + 5, 2), rect(cx - half - 1, base + 1, half * 2 + 3, 1)), BLACK);
  } },
  santahat: { paint(p, a) {
    const { cx, half, base } = seat(a), white = ['#fbf7ee', '#cfcad8', '#ffffff'], tip = Math.max(3, cx - half - 1);
    lining(p, a, '#5f1218');
    p.part(join(poly([cx - half + 1, base - 1], [cx - half + 3, base - 7], [cx - 3, base - 12], [cx + 3, base - 10], [cx + half - 1, base - 1]), tube(2.4, [cx - 2, base - 9.5], [cx - half + 1, base - 10], [tip, base - 7])), RED);
    p.part(join(rect(cx - half - 1, base - 1, half * 2 + 3, 3), rect(cx - half, base - 2, half * 2 + 1, 5)), white);
    p.part(oval(tip, base - 4.5, 2.6, 2.6), white);
  } },
  knighthelm: { paint(p, a) {
    const { cx, half, base } = seat(a), two = a.eyes.length > 1, low = a.eyes[0][1] + 5;
    lining(p, a, '#3a4250');
    p.part(tube(1.9, [cx + 1, base - 9], [cx - 3, base - 13], [cx - half + 1, base - 11], [cx - half - 2, base - 5]), RED); // plume
    p.part(rect(cx - half - 1, base - 1, 4, low - base + 2), STEEL); if (two) p.part(rect(cx + half - 2, base - 1, 4, low - base + 2), STEEL); // cheek guards
    p.part(both(oval(cx, base, half + 1, 9), rect(-20, base - 10, 80, 11)), STEEL);
    p.part(rect(cx, base - 8, 1, 8), [STEEL[2]], flat); p.part(rect(cx + 1, base - 8, 1, 8), [STEEL[1]], flat);
    p.part(rect(cx - half - 1, base - 1, half * 2 + 3, 2), GOLD);
    if (two) p.part(rect(cx, base + 1, 2, Math.max(3, a.eyes[0][1] - base - 1)), STEEL); // nose guard
    for (const x of [cx - half, cx - 4, cx + 5, cx + half]) p.set(x, base - 1, GOLD[2]);
  } },
  robothelm: { paint(p, a) {
    const { cx, half, base } = seat(a);
    lining(p, a, '#2c3442');
    p.part(rect(cx, base - 12, 1, 2), [STEEL[0]], { shade: false }); p.part(oval(cx, base - 13, 1.8, 1.8), ['#ff4a36', '#b3202a', '#ffb09a']);
    for (const s of [-1, 1]) p.part(oval(cx + s * (half + 1), base + 2, 2.2, 4), ['#e8892c', '#a8540f', '#ffc06a']);
    p.part(join(rect(cx - half + 2, base - 10, half * 2 - 3, 12), rect(cx - half, base - 8, half * 2 + 1, 10)), STEEL);
    p.part(rect(cx - half + 1, base - 4, half * 2 - 1, 4), ['#263043'], flat);
    for (let i = cx - half + 3, k = 0; i < cx + half - 1; i += 3, k++) p.part(rect(i, base - 3, 2, 2), [k % 2 ? '#ffd23d' : '#5df0ff'], flat);
    for (const x of [cx - half + 2, cx + half - 2]) p.set(x, base - 7, STEEL[1]);
  } },

  // ---- clothes ----
  plaintee: { under: true, sleeve: TEE, paint(p, a, tall) {
    p.part(torso(tall ? 49 : 60), TEE);
    p.stamp(12, 37, ['s', 's', 's'], { s: TEE[1] }); p.stamp(27, 37, ['s', 's', 's'], { s: TEE[1] });
  } },
  overalls: { under: true, legs: DENIM, paint(p) {
    const body = torso(60);
    for (const x of [12, 25]) p.part(both(body, rect(x, 30, 3, 9)), DENIM);
    p.part(join(both(body, rect(0, 42, 40, 20)), rect(12, 36, 16, 8)), DENIM);
    p.part(rect(16, 40, 8, 3), [DENIM[1]], flat); p.part(rect(16, 40, 8, 1), [DENIM[2]], flat);
    for (const x of [13, 26]) p.stamp(x, 37, ['yy', 'yo'], { y: GOLD[2], o: GOLD[1] });
  } },
  tuxedo: { under: true, sleeve: BLACK, long: true, legs: BLACK, paint(p) {
    const body = torso(60);
    p.part(body, BLACK);
    p.part(both(body, poly([13, 31], [26, 31], [21, 45], [18, 45])), ['#fbf7ee', '#d5d0dc', '#ffffff'], { outline: null });
    p.part(both(body, join(tube(0.9, [13, 31], [18, 45]), tube(0.9, [26, 31], [21, 45]))), ['#6b6488'], flat);
    p.stamp(16, 34, ['rr...rr', 'rrrdrrr', 'rr...rr'], { r: '#d8362a', d: '#8a1a1e' });
    p.set(19, 39, INK); p.set(19, 42, INK);
  } },
  robotsuit: { under: true, sleeve: STEEL, long: true, legs: STEEL, paint(p, a, tall) {
    p.part(join(both(torso(60), rect(0, 33, 40, 30)), rect(8, 35, 24, tall ? 14 : 5)), STEEL);
    p.part(rect(12, 36, 16, 9), ['#263043'], { shade: false });
    p.stamp(14, 38, ['cc.yy.rr', 'cc.yy.rr'], { c: '#5df0ff', y: '#ffd23d', r: '#ff4a36' }); p.stamp(14, 41, ['gggggg..', 'gggggg..'], { g: '#5fdc6a' });
    for (const x of [9, 30]) for (const y of [36, 46]) p.set(x, y, STEEL[1]);
    p.part(rect(12, 48, 16, 1), [STEEL[1]], flat);
  } },

  // ---- accessories: under the chin, so the head overlaps them ----
  scarf: { under: true, paint(p, { neck: { x, y } }) {
    const tones = ['#2f9e8f', '#1c6b66', '#6fd6c2'], stripe = '#ffe08a';
    const tail = poly([x - 9, y + 3], [x - 4, y + 3], [x - 5, y + 13], [x - 10, y + 13]), wrap = both(oval(x - 0.5, y, 11, 4.6), rect(0, y - 1, 40, 8));
    p.part(tail, tones); p.paint(both(tail, join(rect(0, y + 7, 40, 1), rect(0, y + 10, 40, 1))), stripe);
    for (const i of [-10, -8, -6]) p.set(x + i, y + 14, tones[1]); // fringe
    p.part(wrap, tones); for (const i of [-7, -1, 5]) p.paint(both(wrap, rect(x + i, y - 2, 2, 9)), stripe);
  } },
  bowtie: { under: true, paint(p, { neck: { x, y } }) {
    const c = ['#e0a11c', '#a4680f', '#ffd25e'], q = y + 3;
    p.part(join(poly([x - 7, q - 4], [x - 1, q - 1], [x - 1, q + 1], [x - 7, q + 4]), poly([x + 6, q - 4], [x, q - 1], [x, q + 1], [x + 6, q + 4])), c);
    p.part(rect(x - 2, q - 1, 3, 3), ['#c2342c', '#8a1f22', '#ef5f4d']);
    for (const [i, j] of [[-5, -1], [-6, 2], [4, -1], [5, 2]]) p.set(x + i, q + j, '#fffaf0');
  } },
  cape: { under: true, behind(p, { neck: { x, y } }, tall) {
    const end = tall ? 51 : 41, c = ['#8a2fb0', '#5a1a7c', '#b45fd8'];
    p.part(poly([x - 12, y - 1], [x + 11, y - 1], [x + 17, end - 2], [x + 13, end], [x + 8, end - 2], [x - 9, end - 2], [x - 14, end], [x - 18, end - 2]), c);
    for (const s of [-1, 1]) p.part(tube(0.6, [x - 0.5 + s * 11, y + 4], [x - 0.5 + s * 14.5, end - 3]), [c[1]], flat);
  }, paint(p, { neck: { x, y } }) {
    p.part(both(oval(x - 0.5, y - 1, 12, 5), rect(0, y, 40, 8)), ['#8a2fb0', '#5a1a7c', '#b45fd8']);
    p.part(oval(x - 0.5, y + 3.5, 2.6, 2.6), GOLD);
  } },
  backpack: { under: true, behind(p, { neck: { x, y } }) {
    const c = ['#d9702a', '#99430f', '#ffa055'];
    for (const s of [-1, 1]) p.part(oval(x - 0.5 + s * 13, y + 9, 4.6, 6.5), c); // the pack shows on both sides of the body
    p.part(oval(x - 0.5, y + 6, 13, 9), c);
    p.part(tube(1.5, [x - 13, y - 1], [x + 12, y - 1]), ['#5f9a4a', '#3d6e2e', '#8fc674']); // a rolled mat on top
  }, paint(p, { neck: { x, y } }, tall) {
    for (const s of [-1, 1]) { const at = Math.round(x - 0.5 + s * 7.5) - 1; p.part(both(torso(60), rect(at, y, 3, tall ? 15 : 9)), ['#a34c14', '#7c340a', '#d9702a']); p.part(rect(at, y + 6, 3, 2), GOLD, flat); }
  } },
};
export const WARDROBE = Object.fromEntries(ITEMS.map((k) => [k.id, { ...k, ...DRAW[k.id] }]));

// The item on its own, cropped to a small square picture.
export function itemIcon(id) {
  const p = new Pixels(60, HEAD), it = WARDROBE[id]; p.bare = true;
  const body = { head: { x: 20, y: 16, w: 18 }, eyes: [[12, 22], [27, 22]], neck: { x: 20, y: 32, w: 18 } };
  it.behind?.(p, body, true); it.paint(p, body, true);
  if (it.sleeve) for (const [x, s] of [[9, -5], [30, 5]]) p.part(tube(2.4, [x, 36], [x + s, it.long ? 45 : 40]), it.sleeve);
  if (it.legs) for (const x of [14, 25]) p.part(tube(2.6, [x, 49], [x, 53]), it.legs);
  const cells = p.p.flatMap((c, i) => (c ? [[i % SIZE, Math.floor(i / SIZE), c]] : [])), xs = cells.map((k) => k[0]), ys = cells.map((k) => k[1]);
  const n = 38, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n;
  const ox = Math.round((n - 1 - Math.min(...xs) - Math.max(...xs)) / 2), oy = Math.round((n - 1 - Math.min(...ys) - Math.max(...ys)) / 2);
  for (const [x, y, color] of cells) { g.fillStyle = color; g.fillRect(x + ox, y + oy, 1, 1); }
  return c;
}
