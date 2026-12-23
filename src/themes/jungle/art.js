// Jungle: the cast as 40 x 40 pixel art. Bodies are kept plain so cosmetics can be layered on.
// Moods: normal, blink, happy (big combo), worried (stack near the top), sad (lost), talk (tutorial).
import { SIZE, INK, oval, rect, poly, tube, join, cut, both, flip, pair } from '../../client/pixels.js';

const C = 19.5; // the middle of an even-sized grid
const WHITE = '#fdf8ee';

// ---- shared face parts ----
const EYE = {
  normal: ['.www.', 'wiiiw', 'whkiw', 'wkkiw', 'wiiiw', '.www.'],
  worried: ['.www.', 'wwwww', 'wwiww', 'wwkww', 'wwwww', '.www.'],
};
const SHUT = { blink: ['.....', '.....', '.....', 'kkkkk'], happy: ['.....', '..k..', '.k.k.', 'k...k'], sad: ['k...k', '.k.k.', '..k..', '.k.k.', 'k...k'] };
// x, y: top left of the 5 x 6 eye. The second eye is mirrored so both look the same way.
function eyes(p, x, y, mood, iris, { x2 = SIZE - 5 - x, lid } = {}) {
  for (const ex of [x, x2]) {
    if (SHUT[mood]) { p.stamp(ex, y + (mood === 'sad' ? 1 : 0), SHUT[mood], {}); continue; }
    p.part(new Set([...oval(ex + 2, y + 2.5, 2.3, 2.8)]), [WHITE], { shade: false });
    p.stamp(ex, y, EYE[mood], { w: WHITE, i: iris, k: INK, h: '#fff' });
    if (lid && mood === 'normal') { p.stamp(ex, y, ['.lll.', 'lllll', 'lllll', 'kkkkk'], { l: lid }); }
  }
}
const MOUTH = {
  normal: ['k......k', '.kkkkkk.'],
  happy: ['kkkkkkkk', 'kmmmmmmk', 'kmmttmmk', '.kttttk.', '..kkkk..'],
  worried: ['.kk..kk.', 'k..kk..k'],
  sad: ['.kkkkkk.', 'k......k'],
};
MOUTH.blink = MOUTH.normal;
const mouth = (p, y, mood, x = 16) => p.stamp(x, y, MOUTH[mood], { m: '#8a2438', t: '#f08a90' });
const sweat = (p, x, y, mood) => mood === 'worried' && p.stamp(x, y, ['.k..', 'kbk.', 'kbbk', 'kbbk', '.kk.'], { b: '#a9e4ff' });
const body = (p, tones, belly) => { p.part(oval(C, 41, 12, 10), tones); if (belly) p.paint(oval(C, 42, 6.5, 8), belly); };

export const DRAW = {
  dozer(p, m) {
    const fur = ['#a8845c', '#86653f', '#c4a27a'];
    body(p, fur, '#dcc39a'); p.clothe();
    p.part(oval(C, 19, 14, 12), fur);
    p.paint(oval(C, 21, 11, 8.5), '#ecd9b0');
    for (const s of [tube(2.6, [13, 19], [8, 23]), flip(tube(2.6, [13, 19], [8, 23]))]) p.paint(s, '#5e4430');
    p.stamp(17, 5, ['.dd.d.', 'd..d..'], { d: fur[1] });
    eyes(p, 10, 17, m, '#6b3d1c', { lid: '#8d6a4a' });
    p.stamp(17, 22, ['kkkkkk', '.kkkk.'], {});
    mouth(p, 26, m); sweat(p, 34, 7, m);
  },
  pip(p, m) {
    const skin = ['#58b947', '#3c9035', '#86dc68'];
    body(p, skin, '#f6ecb0');
    p.paint(pair(rect(8, 34, 2, 6)), '#3b76cf'); p.clothe();
    p.part(join(oval(C, 22, 15, 9.5), oval(10, 12, 5.5, 6), oval(29, 12, 5.5, 6)), skin);
    p.paint(oval(C, 30, 12, 4.5), '#d3efa0');
    eyes(p, 8, 9, m, '#d8342c');
    p.stamp(17, 20, ['k....k'], { k: skin[1] });
    if (m === 'normal' || m === 'blink') p.stamp(11, 24, ['k................k', '.kk............kk.', '...kkkkkkkkkkkk...'], {});
    else if (m === 'happy') p.stamp(12, 22, ['kkkkkkkkkkkkkkkk', 'kmmmmmmmmmmmmmmk', '.kmmmmmmmmmmmmk.', '..kmmmttttmmmk..', '...kkttttttkk...', '.....kkkkkk.....'], { m: '#8a2438', t: '#f08a90' });
    else mouth(p, 24, m);
    sweat(p, 18, 5, m);
  },
  zuzu(p, m) {
    const grey = ['#9a94a4', '#746e80', '#b9b4c2'];
    const tail = tube(3.4, [29, 38], [35, 33], [36, 26], [33, 19], [35, 12]);
    p.part(tail, [WHITE, '#d9d2cc'], {});
    for (const y of [12, 18, 24, 30, 36]) p.paint(both(tail, rect(26, y, 14, 3)), '#2d2735');
    body(p, grey, WHITE); p.clothe();
    p.part(pair(oval(7.5, 9.5, 4, 5)), grey); p.paint(pair(oval(7.5, 10, 1.6, 2.6)), '#eaa9a0');
    p.part(oval(C, 19.5, 13, 11.5), [WHITE, '#d9d2cc']);
    p.paint(both(oval(C, 19.5, 13, 11.5), rect(0, 0, 40, 13)), grey[0]);
    p.paint(poly([16, 12], [23, 12], [20, 19], [19, 19]), grey[0]);
    p.paint(pair(oval(12, 20, 4.8, 5)), '#2d2735');
    if (m !== 'normal' && m !== 'worried') p.paint(pair(oval(12, 20, 3.4, 3.4)), '#c9a27a');
    eyes(p, 10, 17, m, '#f08a1c');
    p.stamp(17, 23, ['kkkkkk', '.kkkk.', '..kk..'], {});
    mouth(p, 27, m); sweat(p, 3, 15, m);
  },
  tango(p, m) {
    const black = ['#34304a', '#211e30', '#504b6c'];
    body(p, black, '#f4e8c4'); p.clothe();
    p.part(join(oval(15, 19, 11.5, 11.5), poly([10, 9], [7, 1], [13, 5], [15, 0], [19, 9])), black);
    p.paint(oval(17, 21, 7, 8), '#f4e8c4');
    p.paint(oval(17, 18.5, 4.6, 4.8), '#3fa5e0');
    eyes(p, 15, 16, m, '#23479a', { x2: 15 });
    const gap = m === 'happy' ? 4 : m === 'worried' ? 2 : 0, beak = ['#f08a24', '#c9621a', '#ffb452'];
    p.part(poly([24, 24], [37, 24 + gap], [33, 29 + gap], [25, 28 + gap / 2]), ['#d4541e', '#a83c14']);
    if (gap) p.paint(poly([25, 24], [35, 24], [34, 24 + gap], [25, 24 + gap]), '#8a2438');
    const top = join(poly([23, 24], [23, 16], [28, 13], [35, 15], [39, 20], [39, 26], [36, 24]));
    p.part(top, beak); p.paint(both(top, rect(36, 14, 6, 14)), INK);
    if (m === 'sad') p.stamp(13, 13, ['...kkkk', '.kk....'], {});
    sweat(p, 1, 9, m);
  },
  boomer(p, m) {
    const hide = ['#7f9cc4', '#5f7ba6', '#a3bcdc'];
    p.part(pair(oval(6, 18, 6.5, 9.5)), hide); p.paint(pair(oval(6.5, 18.5, 3.6, 6)), '#d99aa6');
    body(p, hide); p.clothe();
    p.part(oval(C, 17, 11.5, 12), hide);
    p.stamp(17, 3, ['d..d..', '.d.d..'], { d: hide[1] });
    eyes(p, 10, 14, m, '#3b2b68');
    p.part(pair(rect(13, 25, 2, 4)), [WHITE], { shade: false });
    if (m === 'happy') {
      p.part(tube(2.8, [C, 22], [22, 28], [29, 28], [33, 22], [33, 14]), hide);
      for (const [x, y] of [[23, 27], [28, 28], [32, 24], [33, 19]]) p.stamp(x - 1, y - 1, ['d.', '.d'], { d: hide[1] });
      p.stamp(29, 4, ['w...w...w', '.w..w..w.'], { w: WHITE });
    } else {
      p.part(tube(2.8, [C, 21], [C, 31], [22, 34]), hide);
      for (const y of [24, 27, 30]) p.stamp(18, y, ['dddd'], { d: hide[1] });
    }
    sweat(p, 30, 1, m);
  },
  prisma(p, m) {
    const pink = ['#e667ae', '#bb4289', '#f898cc'], teal = ['#38b3a3', '#23877b', '#6fdccb'], violet = ['#7a4cc0', '#5a3496', '#9d74dd'];
    p.part(cut(oval(32, 31, 7, 7), oval(32, 31, 2, 2)), teal); p.part(oval(33, 32, 2, 2), teal, { shade: false });
    body(p, ['#c94f98', '#9c3674', '#e077b2'], '#f3cd84');
    for (const y of [34, 37]) p.paint(both(rect(14, y, 12, 1), oval(C, 42, 6, 8)), '#d9a25a');
    p.clothe();
    const crest = poly([7, 17], [8, 9], [14, 3], [23, 0], [22, 4], [28, 5], [26, 8], [31, 12], [30, 17]);
    p.part(crest, violet); p.paint(both(crest, tube(0.6, [12, 14], [15, 7], [21, 3])), teal[0]); p.paint(both(crest, tube(0.6, [18, 14], [21, 8], [25, 6])), teal[0]);
    p.part(join(oval(18, 20, 14, 9.5), oval(27, 22, 8, 6)), pink);
    p.paint(oval(19, 29, 13, 4.5), '#f7b6da');
    for (const [x, y] of [[6, 18], [7, 22], [19, 12]]) p.stamp(x, y, ['tt', 'tt'], { t: teal[0] });
    p.part(oval(12, 18, 5, 5), violet); p.part(oval(26, 18, 5, 5), violet);
    eyes(p, 10, 15, m, '#157a6e', { x2: 24 });
    if (m === 'happy') { p.stamp(13, 25, ['kkkkkkkkkkkkkk', '.kmmmmmmmmmmk.', '..kkkkkkkkkk..'], { m: '#8a2438' }); p.part(join(tube(0.9, [25, 27], [32, 26], [36, 20]), oval(36, 18, 1.8, 1.8)), ['#ee5a6c', '#b93a4e']); }
    else if (m === 'normal' || m === 'blink') p.stamp(11, 25, ['k................', '.kk............kk', '...kkkkkkkkkkkk..'], {}); else mouth(p, 25, m, 15);
    sweat(p, 34, 8, m);
  },
  snaps(p, m) {
    const hide = ['#6f9c45', '#4f7731', '#97c263'];
    body(p, hide, '#e4dc9c');
    for (const y of [35, 38]) p.paint(both(rect(14, y, 12, 1), oval(C, 42, 6, 8)), '#bfb56c');
    p.clothe();
    p.part(join(oval(11.5, 9, 5, 5.5), oval(27.5, 9, 5, 5.5), oval(C, 16, 11.5, 8)), hide);
    const open = m === 'happy';
    if (open) { p.part(oval(C, 29, 15.5, 5.5), hide); p.paint(oval(C, 27, 14, 5), '#8a2438'); p.paint(oval(C, 31, 6, 1.6), '#f08a90'); }
    p.part(oval(C, open ? 20 : 23, 17, open ? 5 : 7), hide);
    p.stamp(14, open ? 17 : 19, ['kk........kk', 'kk........kk'], { k: '#33501f' });
    for (const [x, y] of [[18, 11], [21, 13], [16, 14]]) p.stamp(x, y, ['dd'], { d: hide[1] });
    eyes(p, 9, 6, m, '#e8a91c');
    if (m === 'normal') { p.stamp(8, 4, ['kk.....', '.kkkk..', '....kkk'], {}); p.stamp(25, 4, ['kk.....', '.kkkk..', '....kkk'], {}, true); }
    const tooth = ['www', '.w.'];
    if (open) for (let x = 5; x < 34; x += 5) p.stamp(x, x < 8 || x > 29 ? 24 : 25, tooth, { w: WHITE });
    else {
      const y = (x) => Math.round((m === 'sad' ? 27 : 26) + (m === 'sad' ? -1 : 1) * (2 - ((x - C) / 11.5) ** 2 * 2));
      for (let x = 4; x < 36; x++) p.set(x, m === 'worried' ? 26 + (Math.floor(x / 3) % 2) : y(x), INK);
      if (m !== 'worried') for (const x of [8, 14, 23, 29]) p.stamp(x, y(x + 1) + 1, tooth, { w: WHITE });
    }
    sweat(p, 35, 11, m);
  },
  jinx(p, m) {
    const fur = ['#e39a3b', '#b8722a', '#f6bd68'], spot = '#6b3620';
    body(p, fur, '#f3e2bd');
    for (const [x, y] of [[9, 36], [29, 36]]) p.stamp(x, y, ['s.s', 's..', '.ss'], { s: spot });
    p.clothe();
    p.part(pair(oval(8, 8.5, 4.6, 4.6)), fur); p.paint(pair(oval(8, 9, 2, 2.2)), '#3a2028');
    p.part(oval(C, 19, 14, 12), fur);
    p.paint(oval(C, 26, 8, 4.6), '#f3e2bd'); p.paint(pair(oval(12, 19, 4, 4)), '#f3e2bd');
    const ring = ['.ss', 's..', 's.s'];
    p.stamp(18, 8, ['s..s', '.ss.'], { s: spot }); for (const [x, y] of [[12, 9], [6, 22]]) { p.stamp(x, y, ring, { s: spot }); p.stamp(37 - x, y, ring, { s: spot }, true); }
    eyes(p, 10, 16, m, '#1f9478');
    if (m === 'normal') { p.stamp(9, 13, ['kk.....', '.kkkk..', '...kkkk'], {}); p.stamp(24, 13, ['kk.....', '.kkkk..', '...kkkk'], {}, true); }
    p.stamp(17, 22, ['kppppk', '.kppk.', '..kk..'], { p: '#cf5a6e' });
    mouth(p, 26, m); if (m === 'normal' || m === 'blink') p.stamp(22, 28, ['w', 'w'], { w: WHITE });
    sweat(p, 34, 8, m);
  },
  mossgrin(p, m) {
    const rock = ['#8a93a0', '#626b79', '#aab3bf'], glow = m === 'sad' ? '#4e5664' : m === 'happy' ? '#ff5a2a' : '#ffb02e';
    p.part(rect(4, 32, 32, 9), ['#6b7482', '#4d5562', '#808a98']);
    for (const [x, y, w, h] of [[4, 36, 32, 1], [13, 32, 1, 4], [26, 32, 1, 4], [20, 37, 1, 4]]) p.paint(rect(x, y, w, h), '#3c434f');
    p.part(pair(rect(1, 16, 5, 10)), rock);
    p.part(poly([8, 4], [31, 4], [34, 8], [34, 32], [5, 32], [5, 8]), rock);
    for (const [x, y] of [[9, 24], [30, 10]]) p.stamp(x, y, ['c...', '.c..', '.cc.', '...c'], { c: rock[1] });
    const slot = m === 'worried' ? ['kkkkkkkk', 'kkkggkkk', 'kkkggkkk', 'kkkkkkkk'] : m === 'sad' ? ['kkkkkkkk', 'kggggggk', 'kkkkkkkk'] : ['kkkkkkkk', 'kggggggk', 'kgggwwgk', 'kkkkkkkk'];
    p.stamp(9, 15, slot, { g: glow, w: '#fff2c0' }); p.stamp(23, 15, slot, { g: glow, w: '#fff2c0' }, true);
    const lift = m === 'worried' ? -2 : 0;
    p.stamp(7, 11 + lift, m === 'worried' ? ['....ddddd', '..ddddddd', 'ddddd....'] : ['dddd.....', 'ddddddd..', '..ddddddd', '....ddddd'], { d: '#4d5562' }); p.stamp(24, 11 + lift, m === 'worried' ? ['....ddddd', '..ddddddd', 'ddddd....'] : ['dddd.....', 'ddddddd..', '..ddddddd', '....ddddd'], { d: '#4d5562' }, true);
    p.part(poly([18, 15], [22, 15], [24, 23], [16, 23]), rock);
    const h = m === 'happy' ? 6 : 4, y = m === 'happy' ? 24 : 25;
    p.paint(rect(10, y, 20, h + 1), INK); for (let i = 0; i < 5; i++) { p.stamp(11 + i * 4, y, ['www', 'www'], { w: '#dfe4ea' }); p.stamp(11 + i * 4, y + h - 1, ['ggg', 'ggg'], { g: '#b3bbc6' }); }
    p.part(join(rect(7, 2, 26, 3), oval(10, 6, 3, 3), oval(20, 5, 4, 3), oval(30, 6, 3, 4)), ['#4d8245', '#355f33', '#6fa75c']);
    p.stamp(35, 9, ['v', 'v', '.v', 'v', 'v'], { v: '#4d8245' });
  },
};

// Every character calls p.clothe() after its body and before its head, so shirts sit under the chin.
// Where cosmetics attach, in sprite pixels. head: top middle of the skull and its width.
// hat: only for animals whose eyes stand higher than their skull, so a hat rests on top of the eyes; h is its height.
// eyes: the middle of each eye. neck: middle of the collar and its width.
export const ANCHORS = {
  dozer: { head: { x: 20, y: 7, w: 20 }, eyes: [[12, 20], [27, 20]], neck: { x: 20, y: 32, w: 18 } },
  pip: { head: { x: 20, y: 13, w: 9 }, hat: { x: 20, y: 5, w: 23, h: 7 }, eyes: [[10, 12], [29, 12]], neck: { x: 20, y: 33, w: 18 } },
  zuzu: { head: { x: 20, y: 8, w: 18 }, eyes: [[12, 20], [27, 20]], neck: { x: 20, y: 32, w: 18 } },
  tango: { head: { x: 14, y: 8, w: 16 }, eyes: [[17, 19]], neck: { x: 19, y: 32, w: 18 } },
  boomer: { head: { x: 20, y: 5, w: 17 }, eyes: [[12, 17], [27, 17]], neck: { x: 20, y: 32, w: 18 } },
  prisma: { head: { x: 18, y: 6, w: 16 }, eyes: [[12, 18], [26, 18]], neck: { x: 20, y: 32, w: 18 } },
  snaps: { head: { x: 20, y: 9, w: 11 }, hat: { x: 20, y: 3, w: 22, h: 7 }, eyes: [[11, 9], [28, 9]], neck: { x: 20, y: 32, w: 18 } },
  jinx: { head: { x: 20, y: 7, w: 18 }, eyes: [[12, 19], [27, 19]], neck: { x: 20, y: 32, w: 18 } },
};

// Arms and legs for walking: [base, shade, light]. stone: solid blocks that never walk.
export const LIMBS = {
  dozer: { feet: ['#86653f', '#5e4430', '#a8845c'], arms: ['#a8845c', '#86653f', '#c4a27a'] },
  pip: { feet: ['#f08a24', '#b9590c', '#ffb452'], arms: ['#58b947', '#3c9035', '#86dc68'] },
  zuzu: { feet: ['#4a4356', '#2d2735', '#746e80'], arms: ['#9a94a4', '#746e80', '#b9b4c2'] },
  tango: { feet: ['#f08a24', '#c9621a', '#ffb452'], arms: ['#34304a', '#211e30', '#504b6c'] },
  boomer: { feet: ['#7f9cc4', '#5f7ba6', '#a3bcdc'], arms: ['#7f9cc4', '#5f7ba6', '#a3bcdc'] },
  prisma: { feet: ['#38b3a3', '#23877b', '#6fdccb'], arms: ['#c94f98', '#9c3674', '#e077b2'] },
  snaps: { feet: ['#4f7731', '#33501f', '#6f9c45'], arms: ['#6f9c45', '#4f7731', '#97c263'] },
  jinx: { feet: ['#b8722a', '#6b3620', '#e39a3b'], arms: ['#e39a3b', '#b8722a', '#f6bd68'] },
  mossgrin: { stone: true, feet: ['#6b7482', '#4d5562', '#808a98'] },
};
