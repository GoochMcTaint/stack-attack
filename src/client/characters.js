// Turns the active theme's character art into sprites. The drawings live in src/themes.
import { ART } from '../themes/art.js';
import { ACTIVE } from '../themes/index.js';
import { Pixels, SIZE, oval, rect, tube } from './pixels.js';

export const PIXELS = SIZE;
export const ANCHORS = ART[ACTIVE].ANCHORS;
const draw = (id) => ART[ACTIVE].DRAW[id];

// wear: cosmetics to layer on, each { paint(pixels, anchors, mood) } using the tools in pixels.js.
export function pixelsFor(id, mood = 'normal', wear = []) {
  const p = new Pixels(), talk = mood === 'talk';
  draw(id)(p, talk ? 'normal' : mood);
  if (talk) p.stamp(17, 26, ['kkkkkk', 'kmmmmk', '.kkkk.'], { m: '#8a2438' }); // mouth open mid-word
  const spots = ART[ACTIVE].ANCHORS[id];
  if (spots) for (const item of wear) item.paint(p, spots, mood);
  return p;
}

const cache = new Map();
export function sprite(id, mood = 'normal') {
  const key = `${id}|${mood}`;
  if (!cache.has(key)) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = SIZE;
    pixelsFor(id, mood).p.forEach((color, i) => { if (color) { g.fillStyle = color; g.fillRect(i % SIZE, Math.floor(i / SIZE), 1, 1); } });
    cache.set(key, c);
  }
  return cache.get(key);
}

// Draw with feet at (x, foot). Sizes snap to whole pixels of the screen, so the art stays crisp.
export function drawCharacter(g, id, mood, x, foot, size, { dpr = 1, flip: turn = false } = {}) {
  const z = Math.max(1, Math.round(size * dpr / SIZE)) * SIZE / dpr, snap = (v) => Math.round(v * dpr) / dpr;
  g.save(); g.imageSmoothingEnabled = false; g.translate(snap(x), snap(foot)); if (turn) g.scale(-1, 1);
  g.drawImage(sprite(id, mood), -z / 2, -z, z, z); g.restore();
  return z;
}

// ---- on foot: the same character with arms and legs, for walking down a path ----
export const TALL = 58;
// step: 0 standing, 1 to 4 the walk. Everyone faces right.
export function walkerPixels(id, step = 0, mood = 'normal') {
  const p = new Pixels(TALL), { feet, arms, stone } = ART[ACTIVE].LIMBS[id];
  if (stone) { p.part(rect(7, 40, 11, 17), feet); p.part(rect(22, 40, 11, 17), feet); draw(id)(p, mood); return p; }
  // [foot forward, lift] for the far leg, then the near one
  const [far, near, swing] = [[[0, 0], [0, 0], 0], [[5, 0], [-5, 0], -4], [[1, 0], [0, 3], -1], [[-5, 0], [5, 0], 4], [[0, 3], [1, 0], 1]][step];
  for (const [x, [dx, up], tones] of [[24.5, far, [feet[1], feet[1], feet[0]]], [14.5, near, feet]]) {
    p.part(tube(2.3, [x, 47], [x + dx, 53 - up]), tones);
    p.part(oval(x + dx + 1.2, 54.4 - up, 4, 2.2), tones);
  }
  draw(id)(p, mood);
  for (const [x, s] of [[29.5, -swing], [9.5, swing]]) p.part(tube(2, [x, 38], [x + s * 0.5, 42], [x + s, 45]), arms);
  return p;
}
const walkers = new Map();
export function walker(id, step, mood = 'normal') {
  const key = `${id}|${step}|${mood}`;
  if (!walkers.has(key)) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = SIZE; c.height = TALL;
    walkerPixels(id, step, mood).p.forEach((color, i) => { if (color) { g.fillStyle = color; g.fillRect(i % SIZE, Math.floor(i / SIZE), 1, 1); } });
    walkers.set(key, c);
  }
  return walkers.get(key);
}
