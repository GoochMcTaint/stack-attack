// Jungle: what each character does after finishing Story, in their own home. One small moving picture each, in
// art pixels (STAGE wide and high; the hero is 40 wide and stands on y = FLOOR).
// mood, hop: how the hero looks and whether they jump for joy. at: where they stand; up: how far off the floor.
// back and front paint behind and before the hero. They get s: { t, rect, art, sprite }, where
//   t        seconds since the picture opened, or 0 when movement is turned down
//   rect     (x, y, w, h, color)
//   art      (name, height, paint(pixels), x, y): 40 wide pixel art, drawn once and kept
//   sprite   (id, mood, x, foot, turned): any character's bust
import { INK, oval, rect, poly, tube, join, cut, both } from '../../client/pixels.js';
import { PALETTE } from './blocks.js';

export const STAGE = [240, 120], FLOOR = 112;
const GOLD = ['#f0b52e', '#a8690f', '#ffe08a'], WOOD = ['#8a5a30', '#5c3818', '#b88550'], flat = { outline: null, shade: false };
const wave = (t, speed, k = 0) => Math.sin(t * speed + k);
const PARTY = ['#ffd23d', '#ff5a4a', '#5df0ff', '#9be07a', '#ff8fd0'];
// Paper falling over the whole picture.
const confetti = ({ t, rect: r }, n = 34) => { for (let k = 0; k < n; k++) { const y = (k * 47 + t * (16 + k % 5 * 4)) % 126 - 4; r((k * 71) % 240 + wave(t, 2, k) * 3, y, Math.floor(t * 5 + k) % 3 ? 2 : 1, 2, PARTY[k % 5]); } };
const cup = (p) => { // a trophy
  p.part(cut(join(oval(8, 8, 5, 5), oval(30, 8, 5, 5)), join(oval(8, 8, 3, 3), oval(30, 8, 3, 3))), GOLD);
  p.part(join(rect(9, 2, 21, 9), both(oval(19.5, 10, 10, 9), rect(0, 10, 40, 12))), GOLD); p.part(rect(17, 19, 6, 5), GOLD); p.part(rect(11, 24, 18, 4), WOOD);
  p.stamp(17, 6, ['..ww..', '.www..', '..ww..', '..ww..', '.wwww.'], { w: '#fff6dc' });
};

export const ENDINGS = {
  dozer: {
    title: 'The great nap', text: 'Champion of the jungle, and out like a light. Mossgrin turned out to be an excellent pillow.', mood: 'blink', at: 120, up: 7,
    back(s) {
      s.art('pillows', 24, (p) => { p.part(oval(10, 15, 10, 6), ['#7f9ee0', '#5570ae', '#b5c8f5']); p.part(oval(29, 16, 10, 6), ['#e08fb0', '#a85a7c', '#f7bfd4']); }, 60, FLOOR - 20);
      s.art('mug', 14, (p) => { p.part(cut(oval(26, 7, 4, 4), oval(26, 7, 2, 2)), ['#fff6dc']); p.part(rect(13, 2, 12, 11), ['#fff6dc', '#d6c79c', '#ffffff']); p.part(rect(14, 3, 10, 2), ['#6d3f1a'], flat); }, 146, FLOOR - 12);
    },
    front(s) {
      const { t, rect: r } = s;
      s.sprite('mossgrin', 'blink', 120, FLOOR + 1, true);
      s.art('arms', 20, (p) => { for (const [x, d] of [[6, 0], [33, 0]]) { p.part(tube(2.4, [x, 3], [x + d * 2, 9]), ['#a8845c', '#86653f', '#c4a27a']); for (const k of [-2, 0, 2]) p.part(rect(x + d * 2 + k, 11, 1, 2), ['#f4ecd8'], flat); } }, 100, 74); // draped over the top
      for (let k = 0; k < 3; k++) { const f = (t * 0.28 + k / 3) % 1, x = 128 + f * 26 + wave(t, 2, k) * 2, y = 48 - f * 40, z = 1 + Math.round(f * 2), n = 5; for (const [a, b, w, c] of [[0, 0, n, 0], [3, 1, 1, 0], [2, 2, 1, 0], [1, 3, 1, 0], [0, 4, n, 0]]) { r(x + a * z - 1, y + b * z - 1, w * z + 2, z + 2, INK); } for (const [a, b, w] of [[0, 0, n], [3, 1, 1], [2, 2, 1], [1, 3, 1], [0, 4, n]]) r(x + a * z, y + b * z, w * z, z, '#fff6dc'); }
    },
  },
  pip: {
    title: 'King of the pond', text: 'Pip wrote a victory song. It has one word, and the whole pond knows it.', mood: 'happy', hop: true, at: 120,
    back(s) {
      s.rect(66, FLOOR - 1, 108, 5, '#1f6b46'); s.rect(62, FLOOR + 1, 116, 4, '#2c8f52'); s.rect(70, FLOOR - 2, 100, 3, '#58b867'); // his pad
      for (const [k, x] of [20, 46, 182, 206].entries()) frog(s, x, FLOOR + (k % 2) * 3, k);
    },
    front(s) { for (let k = 0; k < 5; k++) { const f = (s.t * 0.3 + k / 5) % 1, x = [30, 56, 192, 216, 130][k] + wave(s.t, 3, k) * 3, y = 84 - f * 66; note(s, x, y, PARTY[k]); } },
  },
  zuzu: {
    title: 'The after-party', text: 'Zuzu has been juggling for three days. Nobody has the heart to say the party is over.', mood: 'happy', hop: true, at: 120,
    back(s) { for (const y of [14, 18]) for (let x = 0; x < 240; x += 4) if (y === 14) s.rect(x, y + Math.round(Math.sin(x / 240 * Math.PI) * 9), 4, 1, INK); for (let k = 0; k < 12; k++) { const x = 8 + k * 20, y = 15 + Math.round(Math.sin(x / 240 * Math.PI) * 9); for (let j = 0; j < 8; j++) s.rect(x + j / 2, y + j, 8 - j, 1, PARTY[k % 5]); } },
    front(s) {
      for (let k = 0; k < 6; k++) { const f = (s.t * 0.42 + k / 6) % 1, up = f < 0.86; const x = up ? 120 + Math.cos(Math.PI * (1 - f / 0.86)) * 46 : 166 - (f - 0.86) / 0.14 * 92, y = up ? 92 - Math.sin(Math.PI * f / 0.86) * 72 : 92 + Math.sin((f - 0.86) / 0.14 * Math.PI) * 6; block(s, x - 6, y - 6, PALETTE[k % 4]); }
      confetti(s, 22);
    },
  },
  tango: {
    title: 'Encore! Encore!', text: 'Forty-one curtain calls so far. Tango is considering a forty-second.', mood: 'happy', hop: true, at: 120,
    back(s) {
      const sway = wave(s.t, 0.9) * 12;
      s.rect(0, FLOOR - 6, 240, 16, '#7a4522'); s.rect(0, FLOOR - 6, 240, 1, '#c98a4a'); for (let x = 0; x < 240; x += 24) s.rect(x, FLOOR - 5, 1, 14, '#5c3318');
      for (let y = 0; y < FLOOR; y += 2) for (const [from, to] of [[40, 120 + sway], [200, 120 - sway]]) { const f = y / FLOOR, x = from + (to - from) * f, w = 5 + f * 26; for (let q = -w; q < w; q += 4) s.rect(x + q + (y % 4), y, 2, 1, '#fff6c8'); }
      for (const side of [0, 1]) for (let k = 0; k < 6; k++) { const w = 8, x = side ? 240 - (k + 1) * w : k * w, low = 100 - k * k * 2.2; s.rect(x, 0, w, low, k % 2 ? '#a82430' : '#c9343c'); s.rect(x, 0, 2, low, '#e8605a'); s.rect(x, low - 3, w, 3, GOLD[0]); }
      for (let x = 0; x < 240; x += 16) { s.rect(x, 0, 16, 9, '#a82430'); s.rect(x + 2, 9, 12, 3, '#a82430'); s.rect(x + 2, 11, 12, 2, GOLD[0]); }
    },
    front(s) { for (let k = 0; k < 7; k++) { const f = (s.t * 0.4 + k / 7) % 1, x = (k % 2 ? 0 : 240) + (k % 2 ? 1 : -1) * f * (60 + k * 7), y = 70 - Math.sin(f * Math.PI * 0.8) * 48 + f * 30; rose(s, x, y, k); } for (const x of [12, 60, 108, 156, 204]) { s.rect(x, 113, 24, 7, INK); s.rect(x + 1, 114, 22, 6, '#4a4360'); s.rect(x + 4, 112, 16, 2, '#fff0a8'); } },
  },
  boomer: {
    title: 'Make it rain', text: 'Free showers for everyone. Boomer never forgets a friend, or a victory lap.', mood: 'happy', at: 120,
    back(s) { ['#ff6a5a', '#ffb14a', '#ffe86a', '#7fdc7a', '#6fc8f5', '#a98af0'].forEach((c, k) => { for (let a = 0; a <= 90; a++) { const q = Math.PI * a / 90, r = 104 - k * 4; s.rect(120 - Math.cos(q) * r, 116 - Math.sin(q) * r, 5, 4, c); } }); },
    front(s) {
      for (let k = 0; k < 60; k++) { const f = (s.t * 0.55 + k / 60) % 1, d = k % 2 ? 1 : -1, far = 18 + (k * 29 % 62), x = 120 + d * far * f, y = 60 - Math.sin(f * Math.PI * 0.72) * (38 + k % 7 * 3) + f * f * 58; if (y < 116) { s.rect(x, y, 2, k % 3 ? 3 : 2, k % 4 ? '#8fdcff' : '#ffffff'); } }
      for (const [k, x] of [58, 178].entries()) s.art('duck', 16, (p) => { p.part(join(oval(16, 11, 8, 4), oval(22, 5, 4, 4)), ['#ffd23d', '#d99a1c', '#fff0a0']); p.part(rect(26, 5, 4, 2), ['#ff8a2a'], { shade: false }); p.set(23, 4, INK); }, x - 18, FLOOR - 10 + Math.round(wave(s.t, 3, k * 2)));
      s.rect(0, 116, 240, 4, '#3b8fb5'); for (let k = 0; k < 12; k++) s.rect((k * 21 + s.t * 12) % 250 - 8, 116 + k % 2 * 2, 9, 1, '#a6dcf2');
    },
  },
  prisma: {
    title: 'A masterpiece', text: 'It is a self-portrait. Prisma would like you to look closely, and then clap.', mood: 'normal', at: 82,
    back(s) {
      const c = ['#ffd24a', '#6fe0e8', '#ff8fd0', '#9be07a'][Math.floor(s.t / 1.2) % 4];
      s.art('legs', 24, (p) => { p.part(tube(1.5, [8, 0], [2, 22]), WOOD); p.part(tube(1.5, [31, 0], [37, 22]), WOOD); }, 138, FLOOR - 24);
      s.rect(131, 24, 54, 68, INK); s.rect(132, 25, 52, 66, GOLD[1]); s.rect(133, 26, 50, 64, GOLD[0]); s.rect(133, 26, 50, 1, GOLD[2]); s.rect(133, 26, 1, 64, GOLD[2]); s.rect(136, 29, 44, 58, INK); s.rect(137, 30, 42, 56, c);
      for (let k = 0; k < 5; k++) s.rect(137, 34 + k * 11, 42, 3, '#ffffff50');
      s.sprite('prisma', 'happy', 158, 86, true);
    },
    front(s) { PARTY.forEach((c, k) => { const x = 14 + k * 9, y = FLOOR - 2 + k % 2 * 3; s.rect(x - 1, y - 9, 9, 10, INK); s.rect(x, y - 8, 7, 8, '#c9cfdd'); s.rect(x, y - 8, 7, 3, c); s.rect(x + 1 + k % 3, y - 5, 2, 3, c); }); for (let k = 0; k < 8; k++) if (Math.floor(s.t * 3 + k * 1.7) % 4 === 0) star(s, [128, 188, 134, 190, 158, 126, 186, 150][k], [26, 40, 88, 84, 20, 60, 62, 96][k]); },
  },
  snaps: {
    title: 'Dinner is served', text: 'Everybody was invited to the feast. For some reason they all sat at the far end.', mood: 'happy', at: 62,
    back(s) { ['pip', 'dozer', 'zuzu'].forEach((id, k) => s.sprite(id, 'worried', 160 + k * 25, 102 + k % 2 * 2 + (Math.floor(s.t * 8 + k) % 2 && s.t ? 1 : 0), true)); },
    front(s) {
      s.rect(20, 92, 212, 3, INK); s.rect(20, 95, 212, 16, INK); s.rect(21, 93, 210, 3, '#ffffff'); s.rect(21, 96, 210, 13, '#e9dfc8'); for (let x = 21; x < 231; x += 14) { s.rect(x, 96, 7, 13, '#d8433a'); s.rect(x + 3, 109, 8, 2, '#e9dfc8'); }
      s.art('cake', 26, (p) => { p.part(rect(9, 13, 22, 10), ['#f7c8da', '#d98cab', '#ffe6f0']); p.part(rect(13, 5, 14, 8), ['#fff6e4', '#e0cda4', '#ffffff']); p.part(oval(19.5, 3, 1.8, 1.8), ['#e0452e', '#9c1f22', '#ff8a70']); for (let x = 10; x < 30; x += 4) p.part(rect(x, 13, 2, 3), ['#fffaf0'], flat); }, 86, 70);
      s.art('fruit', 18, (p) => { p.part(oval(13, 8, 4, 4), ['#e0452e', '#9c1f22', '#ff8a70']); p.part(oval(26, 8, 4, 4), ['#9bcf3a', '#5f8a1c', '#cdf07a']); p.part(oval(19.5, 6, 4.5, 4.5), ['#ff9a2e', '#c9621a', '#ffc87a']); p.part(both(oval(19.5, 9, 12, 7), rect(0, 10, 40, 10)), ['#5fa8c8', '#3a7696', '#a0dcf2']); }, 124, 77);
      for (const x of [84, 128, 168]) { const f = s.t ? Math.floor(s.t * 9 + x) % 3 : 1; s.rect(x - 1, 79, 5, 14, INK); s.rect(x, 80, 3, 13, '#fff6dc'); s.rect(x, 73 - f, 3, 6 + f, '#ff8a2a'); s.rect(x + 1, 75, 1, 4, '#fff0a8'); }
      for (let k = 0; k < 12; k++) if (Math.floor(s.t * 2 + k * 2.3) % 3) s.rect((k * 53 + wave(s.t, 0.8, k) * 8) % 240, 12 + (k * 31) % 56 + wave(s.t, 1.1, k * 2) * 4, 2, 2, '#f4ff9a');
    },
  },
  jinx: {
    title: 'Never in doubt', text: 'One trophy was plenty. Jinx had eight more made, just to be sure.', mood: 'happy', hop: true, at: 120,
    back(s) {
      for (let k = 0; k < 14; k++) { const a = Math.PI * (k + (s.t * 0.12) % 1) / 7; for (let d = 26; d < 150; d += 3) s.rect(120 + Math.cos(a) * d, 62 + Math.sin(a) * d, 3, 3, '#ffe08a58'); }
      s.rect(0, FLOOR - 1, 240, 9, '#4a1c3a');
      for (const [x, y] of [[10, 0], [48, 0], [152, 0], [190, 0], [28, 27], [172, 27], [-8, 27], [208, 27]]) s.art('cup', 30, cup, x, FLOOR - 28 - y);
    },
    front(s) { for (let k = 0; k < 10; k++) if (Math.floor(s.t * 3 + k * 1.3) % 4 === 0) star(s, 18 + (k * 67) % 206, 60 + (k * 23) % 42); confetti(s, 24); },
  },
  mossgrin: {
    title: 'Set in stone', text: 'Nine thousand years alone on that hill. As it turns out, all he had to do was ask.', mood: 'happy', at: 120,
    back(s) {
      ['snaps', 'jinx', 'boomer', 'tango'].forEach((id, k) => s.sprite(id, 'happy', [22, 62, 178, 218][k], FLOOR - 12 - (k % 2) * 3 - hopping(s.t, k), k > 1));
      ['pip', 'zuzu', 'prisma', 'dozer'].forEach((id, k) => s.sprite(id, 'happy', [40, 82, 158, 200][k], FLOOR + 6 - hopping(s.t, k + 5), k > 1));
    },
    front(s) {
      const y = FLOOR - 58; for (let k = 0; k < 9; k++) { const x = 104 + k * 4, d = Math.round(Math.sin(k / 8 * Math.PI) * 5); s.rect(x - 1, y + d - 1, 5, 5, INK); s.rect(x, y + d, 3, 3, ['#ff8fb8', '#ffd24a', '#8fd8ff'][k % 3]); s.rect(x + 1, y + d + 1, 1, 1, '#fffdf0'); } // a flower crown
      confetti(s, 40);
    },
  },
};

const hopping = (t, k) => Math.max(0, wave(t, 6, k * 1.3)) * 6;
const star = (s, x, y) => { s.rect(x - 3, y, 7, 1, '#fffdf0'); s.rect(x, y - 3, 1, 7, '#fffdf0'); s.rect(x - 1, y - 1, 3, 3, '#ffffff'); };
const note = (s, x, y, c) => { x = Math.round(x); y = Math.round(y); s.rect(x - 1, y + 5, 6, 5, INK); s.rect(x + 2, y - 1, 6, 8, INK); s.rect(x, y + 6, 4, 3, c); s.rect(x + 3, y, 1, 8, c); s.rect(x + 4, y, 3, 2, c); };
const rose = (s, x, y, k) => { x = Math.round(x); y = Math.round(y); s.rect(x + (k % 2 ? -6 : 3), y + 2, 6, 2, '#2c7230'); s.rect(x - 2, y - 1, 6, 6, INK); s.rect(x - 1, y, 4, 4, '#ff4a5a'); s.rect(x, y + 1, 2, 2, '#ffb0b8'); };
const block = (s, x, y, p) => { x = Math.round(x); y = Math.round(y); s.rect(x, y, 12, 12, INK); s.rect(x + 1, y + 1, 10, 10, p.dark); s.rect(x + 1, y + 1, 10, 8, p.base); s.rect(x + 2, y + 1, 8, 1, p.light); s.rect(x + 3, y + 4, 2, 3, INK); s.rect(x + 7, y + 4, 2, 3, INK); };
function frog(s, x, y, k) { // one of the choir
  const up = s.t ? Math.max(0, Math.round(wave(s.t, 6, k * 1.6) * 5)) : 0, sing = up > 1;
  s.art(sing ? 'frogsing' : 'frog', 18, (p) => {
    const g = ['#58b947', '#3c9035', '#86dc68']; p.part(oval(19.5, 12, 8, 5), g); p.part(join(oval(15, 5, 2.6, 2.6), oval(24, 5, 2.6, 2.6), oval(19.5, 8, 7, 3.6)), g);
    for (const e of [15, 24]) { p.part(rect(e - 1, 4, 3, 3), ['#fdf8ee'], flat); p.set(e, 5, INK); } if (sing) p.part(oval(19.5, 9, 3, 1.6), ['#8a2438'], { shade: false }); else p.part(rect(16, 9, 8, 1), [INK], flat);
  }, x - 20, y - 17 - up);
}
