// Pixel-art tiles, 23 x 24: power-ups for the Powers page (the same symbols as in battle) and Adventure perks.
import { Pixels, INK, SIZE, oval, rect, both, cut, join, poly, tube } from './pixels.js';

const turn = (rows) => [...rows].reverse().map((r) => [...r].reverse().join(''));
const FLAKE = ['.......k.......', '.....k.k.k.....', '......kkk......', '.k.k...k...k.k.', '..kk...k...kk..', '.kkkk..k..kkkk.', '....kk.k.kk....', '.....kkkkk.....'];
const SPIN = ['....kkkkk...k..', '..kkkkkkkkk.kk.', '.kkkk...kkkkkk.', '.kk.......kkkk.', 'kkk......kkkkk.', 'kk.............'];
const UP = ['.......k.......', '......kkk......', '.....kkkkk.....', '....kkkkkkk....', '...kkkk.kkkk...', '..kkkk...kkkk..', '..kk.......kk..'];
const VINE = ['.........kk....', '..kkk...kk.....', '.kkkkk..k......', '.kkkkkkkk......', '..kkk..kk......', '.......kk.kkk..', '........kkkkkk.', '........kkkkkk.', '..kkk..kk.kkk..', '.kkkkkkk.......', '.kkkkkk........', '..kkk.kk.......', '.......kk......', '........kkk....', '..........k....'];
const flat = { outline: null, shade: false };
const DRAW = [
  (p, x, y) => p.stamp(x, y, [...FLAKE, ...turn(FLAKE).slice(1)], {}),
  (p, x, y) => {
    p.part(oval(x + 6, y + 9, 5.4, 5.4), ['#3b3550', INK, '#6b6480'], { outline: null }); p.stamp(x + 3, y + 6, ['.ww', 'ww.', 'w..'], { w: '#cfc9e0' });
    p.stamp(x + 8, y, ['...kk..y.', '..k..koyo', '.kk...yoy', 'kkkk...y.', '.kkk.....'], { y: '#ffc93d', o: '#ff5a2a' });
  },
  (p, x, y) => p.stamp(x, y, [...SPIN, ...Array(3).fill('.'), ...turn(SPIN)], {}),
  (p, x, y) => p.stamp(x, y, [...UP, ...UP], {}),
  (p, x, y) => p.stamp(x, y, VINE, {}),
  (p, x, y) => { // half and half
    p.part(oval(x + 7, y + 7, 7, 7), [INK], flat); p.part(both(oval(x + 7, y + 7, 5, 5), rect(x, y, 7, 15)), ['#fffdf6'], flat);
  },
  (p, x, y) => { // a steel ball and the bounces behind it
    p.part(oval(x + 9, y + 5, 4.6, 4.6), ['#8d93a6', '#5b6072', '#c9cfdd'], { outline: INK }); p.stamp(x + 6, y + 2, ['.ww', 'ww.', 'w..'], { w: '#ffffff' });
    for (const [a, b, n] of [[4, 11, 2], [1, 13, 2], [0, 9, 2]]) p.part(rect(x + a, y + b, n, n), [INK], { outline: null, shade: false });
  },
];
// One for each line in src/shared/perks.js.
const RED = ['#e0452e', '#9c1f22', '#ff8a70'], GOLD = ['#f0b52e', '#b0700f', '#ffe08a'], BLUE = ['#3f8fd0', '#24568c', '#8fd0f5'], GRAY = ['#a9b0bf', '#6b7284', '#dfe4ee'], GREEN = ['#4fae4a', '#2c7230', '#9be07a'];
const PERK = {
  bomb: (p, x, y) => { const burst = (r, s) => poly(...Array.from({ length: 16 }, (_, k) => [Math.cos, Math.sin].map((f, i) => [x, y][i] + 7 + Math.round(f(k * Math.PI / 8) * (k % 2 ? s : r))))); p.part(burst(8.4, 5), ['#e0452e', '#b3261a', '#ff7a4a']); p.part(burst(5.6, 3.6), ['#ffc93d'], flat); p.part(oval(x + 7, y + 7, 1.8, 1.8), ['#fffdf6'], flat); },
  chain: (p, x, y) => { for (const [a, b] of [[10, 3], [4, 11], [7, 7]]) p.part(cut(oval(x + a, y + b, 3.8, 3.8), oval(x + a, y + b, 1.6, 1.6)), a === 7 ? GOLD : GRAY); },
  ward: (p, x, y) => { p.part(join(rect(x + 1, y, 13, 8), poly([x + 1, y + 8], [x + 13, y + 8], [x + 7, y + 15])), BLUE); p.part(join(rect(x + 6, y + 2, 3, 9), rect(x + 3, y + 4, 9, 3)), ['#fffdf6'], { outline: null }); },
  heavy: (p, x, y) => { p.part(tube(1.2, [x + 6, y + 8], [x + 1, y + 14]), ['#a8652a', '#74401a', '#d99a5a']); p.part(poly([x + 5, y], [x + 14, y + 8], [x + 10, y + 12], [x + 1, y + 4]), GRAY); },
  slow: (p, x, y) => { p.part(join(tube(1.5, [x + 1, y + 13], [x + 12, y + 13], [x + 13, y + 8]), rect(x, y + 12, 13, 3)), GREEN); for (const a of [11, 14]) p.part(rect(x + a, y + 3, 1, 4), [INK], flat); p.part(oval(x + 5, y + 7, 5.2, 5.2), ['#d99a4a', '#8a5526', '#ffd08a']); p.stamp(x + 3, y + 4, ['.kkk.', 'k...k', 'k.k.k', 'k.kk.', '.k...'], { k: '#6d3f1a' }); },
  score: (p, x, y) => { p.part(oval(x + 7, y + 7, 7, 7), GOLD); p.stamp(x + 4, y + 3, ['...k...', '.kkkkk.', 'kk.k...', '.kkkk..', '...kkk.', '...k.kk', '.kkkkk.', '...k...'], { k: '#7c4a06' }); },
  luck: (p, x, y) => { p.part(tube(0.8, [x + 7, y + 8], [x + 10, y + 14]), GREEN); for (const [a, b] of [[4, 4], [10, 4], [4, 9], [10, 9]]) p.part(oval(x + a, y + b, 3, 2.8), GREEN); p.part(rect(x + 6, y + 6, 3, 2), ['#9be07a'], { outline: null }); },
  encore: (p, x, y) => { p.part(cut(oval(x + 7, y + 8, 6.6, 6.6), join(oval(x + 7, y + 8, 3.4, 3.4), poly([x + 7, y + 7], [x + 15, y + 1], [x + 16, y + 8]))), ['#a04de8', '#6a24a8', '#d3a0ff']); p.part(poly([x + 8, y - 1], [x + 14, y + 3], [x + 8, y + 7]), ['#a04de8', '#6a24a8', '#d3a0ff']); },
  pinball: (p, x, y) => { p.part(oval(x + 8, y + 5, 5, 5), GRAY); p.stamp(x + 5, y + 2, ['.ww', 'ww.', 'w..'], { w: '#ffffff' }); p.part(tube(1.4, [x + 1, y + 10], [x + 7, y + 13]), RED); p.part(tube(1.4, [x + 14, y + 10], [x + 9, y + 13]), RED); },
  bond: (p, x, y) => { for (const [a, b, c] of [[0, 1, ['#e5473f', '#9c1f22', '#ff9a8a']], [8, 1, ['#f7c62e', '#b0700f', '#fff0a0']], [0, 9, ['#2f86e8', '#1c4f9c', '#8fc8ff']], [8, 9, ['#45b04a', '#23702c', '#a0ea90']]]) p.part(rect(x + a, y + b, 6, 6), c); p.part(poly([x + 7, y + 3], [x + 11, y + 8], [x + 7, y + 13], [x + 3, y + 8]), ['#fffdf6']); p.stamp(x + 5, y + 6, ['r.r.r', 'rrrrr', '.rrr.', '..r..'], { r: '#e0452e' }); },
  eater: (p, x, y) => { p.part(cut(oval(x + 6, y + 7, 6.6, 6.6), poly([x + 6, y + 7], [x + 15, y + 1], [x + 15, y + 13])), GREEN); p.set(x + 6, y + 3, INK); p.set(x + 7, y + 3, INK); p.set(x + 6, y + 4, INK); p.set(x + 7, y + 4, INK); p.part(rect(x + 11, y + 5, 4, 4), GRAY); },
  stand: (p, x, y) => { p.part(rect(x, y + 1, 15, 2), RED); for (const [a, h] of [[1, 6], [6, 9], [11, 5]]) p.part(rect(x + a, y + 14 - h, 3, h), GOLD); p.part(tube(0.7, [x + 4, y + 8], [x + 7, y + 4], [x + 10, y + 8]), ['#fffdf6'], { shade: false }); },
  patience: (p, x, y) => { p.part(rect(x + 2, y, 11, 2), GOLD); p.part(rect(x + 2, y + 13, 11, 2), GOLD); p.part(poly([x + 3, y + 2], [x + 11, y + 2], [x + 8, y + 7], [x + 11, y + 12], [x + 3, y + 12], [x + 6, y + 7]), ['#e9f4ff', '#b8cfe6', '#ffffff']); p.part(join(poly([x + 5, y + 4], [x + 9, y + 4], [x + 7, y + 7]), rect(x + 4, y + 10, 7, 3)), ['#a04de8'], { outline: null }); },
  glass: (p, x, y) => { p.part(tube(3, [x + 4, y + 9], [x + 11, y + 4]), ['#8fd8f0', '#4a98bd', '#e4faff']); p.part(oval(x + 12, y + 3, 1.6, 2), ['#2a4a66'], flat); p.part(tube(0.4, [x + 6, y + 6], [x + 7, y + 8], [x + 9, y + 8]), ['#ffffff'], flat); p.part(oval(x + 4, y + 12, 2.6, 2.6), ['#c98a4a', '#8a5526', '#edbd82']); },
};
const STAR = ['.....k.....', '....kyk....', '....kyk....', 'kkkkyyykkkk', 'kywyyyyyyok', '.kywyyyyok.', '..kyyyyok..', '..kyyyyok..', '.kyyokyyok.', '.kyok.kyok.', '.kkk...kkk.'];
// got: a bright star, or the empty place for one.
export function pixelStar(got = true) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), key = got ? { k: INK, y: '#ffc93d', o: '#e08a1c', w: '#fff6c8' } : { k: '#6b6488', y: '#3b3550', o: '#3b3550', w: '#3b3550' };
  c.width = c.height = 11; STAR.forEach((r, y) => [...r].forEach((k, x) => { if (k !== '.') { g.fillStyle = key[k]; g.fillRect(x, y, 1, 1); } }));
  return c;
}
export const pixelPower = (kind) => tile(DRAW[kind]);
export const pixelPerk = (id) => tile(PERK[id]);
function tile(draw) {
  const p = new Pixels();
  for (const [y, h, x] of [[0, 24, 2], [1, 22, 1], [2, 20, 0]]) p.part(rect(x, y, 23 - x * 2, h), [INK], flat);
  p.part(rect(2, 3, 19, 17), ['#fffdf6'], flat); p.part(rect(3, 2, 17, 19), ['#fffdf6'], flat); p.part(rect(3, 20, 17, 1), ['#cfc8b8'], flat);
  draw(p, 4, 4);
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 23; c.height = 24;
  p.p.forEach((color, i) => { if (color) { g.fillStyle = color; g.fillRect(i % SIZE, Math.floor(i / SIZE), 1, 1); } });
  return c;
}
