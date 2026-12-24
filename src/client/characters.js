// Turns the active theme's character art into sprites. The drawings live in src/themes.
import { ART } from '../themes/art.js';
import { WARDROBE } from './wardrobe.js';
import { ACTIVE } from '../themes/index.js';
import { Pixels, SIZE, HEAD, toCanvas, oval, rect, tube, both } from './pixels.js';

export const PIXELS = SIZE;
export const ANCHORS = ART[ACTIVE].ANCHORS;
const draw = (id) => ART[ACTIVE].DRAW[id];

// wear: collectibles, as ids (see wardrobe.js) or as { paint(pixels, anchors), under } objects.
const LAYER = ['clothes', 'eyewear', 'hats', 'accessories']; // drawn in this order
const items = (wear) => wear.map((w) => (typeof w === 'string' ? WARDROBE[w] : w)).filter(Boolean).sort((a, b) => LAYER.indexOf(a.slot) - LAYER.indexOf(b.slot));
const back = (p, id, wear, tall) => { const spots = ART[ACTIVE].ANCHORS[id]; if (spots) for (const w of items(wear)) w.behind?.(p, spots, tall); };
function paint(p, id, mood, wear, tall) {
  const talk = mood === 'talk', spots = ART[ACTIVE].ANCHORS[id], on = spots ? items(wear) : []; // the boss wears nothing
  p.dress = () => { for (const w of on) if (w.under) w.paint(p, spots, tall); };
  draw(id)(p, talk ? 'normal' : mood);
  if (talk) p.stamp(17, 26, ['kkkkkk', 'kmmmmk', '.kkkk.'], { m: '#8a2438' }); // mouth open mid-word
  for (const w of on) if (!w.under) w.paint(p, spots, tall);
  return on;
}
export function pixelsFor(id, mood = 'normal', wear = []) { const p = new Pixels(SIZE, HEAD); back(p, id, wear, false); paint(p, id, mood, wear, false); return p; }

const cache = new Map();
// SIZE wide, and SIZE tall under HEAD rows of headroom.
export function sprite(id, mood = 'normal', wear = []) {
  const key = `${id}|${mood}|${wear}`;
  if (!cache.has(key)) cache.set(key, toCanvas(pixelsFor(id, mood, wear)));
  return cache.get(key);
}

// Draw with feet at (x, foot). Sizes snap to whole pixels of the screen, so the art stays crisp.
export function drawCharacter(g, id, mood, x, foot, size, { dpr = 1, flip: turn = false, wear = [] } = {}) {
  const z = Math.max(1, Math.round(size * dpr / SIZE)) * SIZE / dpr, snap = (v) => Math.round(v * dpr) / dpr;
  g.save(); g.imageSmoothingEnabled = false; g.translate(snap(x), snap(foot)); if (turn) g.scale(-1, 1);
  g.drawImage(sprite(id, mood, wear), -z / 2, -z * (1 + HEAD / SIZE), z, z * (1 + HEAD / SIZE)); g.restore();
  return z;
}

// ---- on foot: the same character with arms and legs, for walking down a path ----
export const TALL = 58;
// step: 0 standing, 1 to 4 the walk. Everyone faces right.
export function walkerPixels(id, step = 0, mood = 'normal', wear = []) {
  const p = new Pixels(TALL, HEAD), { feet, arms, stone } = ART[ACTIVE].LIMBS[id];
  if (stone) { p.part(rect(7, 40, 11, 17), feet); p.part(rect(22, 40, 11, 17), feet); draw(id)(p, mood); return p; }
  back(p, id, wear, true);
  const legs = ART[ACTIVE].ANCHORS[id] && items(wear).find((w) => w.legs)?.legs;
  // [foot forward, lift] for the far leg, then the near one
  const [far, near, swing] = [[[0, 0], [0, 0], 0], [[5, 0], [-5, 0], -4], [[1, 0], [0, 3], -1], [[-5, 0], [5, 0], 4], [[0, 3], [1, 0], 1]][step];
  for (const [x, [dx, up], tones] of [[24.5, far, [feet[1], feet[1], feet[0]]], [14.5, near, feet]]) {
    p.part(tube(2.3, [x, 47], [x + dx, 53 - up]), legs || tones);
    p.part(oval(x + dx + 1.2, 54.4 - up, 4, 2.2), tones);
  }
  const { sleeve, long } = paint(p, id, mood, wear, true).find((w) => w.sleeve) || {};
  for (const [x, s] of [[29.5, -swing], [9.5, swing]]) {
    const arm = tube(2, [x, 38], [x + s * 0.5, 42], [x + s, 45]);
    p.part(arm, arms); if (sleeve) p.part(both(arm, rect(0, 30, 40, long ? 15 : 12)), sleeve);
  }
  return p;
}
const walkers = new Map();
export function walker(id, step, mood = 'normal', wear = []) {
  const key = `${id}|${step}|${mood}|${wear}`;
  if (!walkers.has(key)) walkers.set(key, toCanvas(walkerPixels(id, step, mood, wear)));
  return walkers.get(key);
}
