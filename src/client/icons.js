// Pixel-art power-up tiles for the Powers page: the same symbols as in battle, 23 x 24.
import { Pixels, INK, SIZE, oval, rect, both } from './pixels.js';

const turn = (rows) => [...rows].reverse().map((r) => [...r].reverse().join(''));
const FLAKE = ['.......k.......', '.....k.k.k.....', '......kkk......', '.k.k...k...k.k.', '..kk...k...kk..', '.kkkk..k..kkkk.', '....kk.k.kk....', '.....kkkkk.....'];
const SPIN = ['....kkkkk...k..', '..kkkkkkkkk.kk.', '.kkkk...kkkkkk.', '.kk.......kkkk.', 'kkk......kkkkk.', 'kk.............'];
const UP = ['.......k.......', '......kkk......', '.....kkkkk.....', '....kkkkkkk....', '...kkkk.kkkk...', '..kkkk...kkkk..', '..kk.......kk..'];
const VINE = ['.........kk....', '..kkk...kk.....', '.kkkkk..k......', '.kkkkkkkk......', '..kkk..kk......', '.......kk.kkk..', '........kkkkkk.', '........kkkkkk.', '..kkk..kk.kkk..', '.kkkkkkk.......', '.kkkkkk........', '..kkk.kk.......', '.......kk......', '........kkk....', '..........k....'];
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
    const flat = { outline: null, shade: false };
    p.part(oval(x + 7, y + 7, 7, 7), [INK], flat); p.part(both(oval(x + 7, y + 7, 5, 5), rect(x, y, 7, 15)), ['#fffdf6'], flat);
  },
  (p, x, y) => { // a steel ball and the bounces behind it
    p.part(oval(x + 9, y + 5, 4.6, 4.6), ['#8d93a6', '#5b6072', '#c9cfdd'], { outline: INK }); p.stamp(x + 6, y + 2, ['.ww', 'ww.', 'w..'], { w: '#ffffff' });
    for (const [a, b, n] of [[4, 11, 2], [1, 13, 2], [0, 9, 2]]) p.part(rect(x + a, y + b, n, n), [INK], { outline: null, shade: false });
  },
];
export function pixelPower(kind) {
  const p = new Pixels(), flat = { outline: null, shade: false };
  for (const [y, h, x] of [[0, 24, 2], [1, 22, 1], [2, 20, 0]]) p.part(rect(x, y, 23 - x * 2, h), [INK], flat);
  p.part(rect(2, 3, 19, 17), ['#fffdf6'], flat); p.part(rect(3, 2, 17, 19), ['#fffdf6'], flat); p.part(rect(3, 20, 17, 1), ['#cfc8b8'], flat);
  DRAW[kind](p, 4, 4);
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 23; c.height = 24;
  p.p.forEach((color, i) => { if (color) { g.fillStyle = color; g.fillRect(i % SIZE, Math.floor(i / SIZE), 1, 1); } });
  return c;
}
