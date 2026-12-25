// Jungle: what stands in the story's scenes. Each paints with s, in the characters' own pixels:
//   rect   (x, y, w, h, color): x from the middle of the picture, y from the floor, negative is up
//   disc   (x, y, r, color)
//   block  (x, y, c, size): one of the game's tiles
//   t      seconds since the scene opened. hit: seconds since the stone landed, or -1. dark: the lights are out
//   n      which line is being said
// The stone itself lands at LANDING and is drawn by the scene. back is behind the characters, front before them.
const INK = '#1e1728', WOOD = ['#8a5a30', '#5c3818', '#b88550'], GOLD = ['#f0b52e', '#a8690f', '#ffe08a'];
export const LANDING = 42; // where the stone comes down
const bits = (s, colors, n = 14) => { // what is left of it, thrown outward and lying around
  for (let k = 0; k < n; k++) { const f = Math.min(1, s.hit / 0.6), a = (k * 37 % 100) / 100, x = LANDING + (a - 0.5) * 78 * f, y = -Math.sin(f * Math.PI) * (12 + k * 7 % 22) - 2; if (s.hit >= 0) { s.rect(x - 1, y - 1, 6, 4, INK); s.rect(x, y, 4, 2, colors[k % colors.length]); } }
};
const post = (s, x, h) => { s.rect(x - 1, -h - 1, 7, h + 2, INK); s.rect(x, -h, 5, h, WOOD[0]); s.rect(x + 3, -h, 2, h, WOOD[1]); s.rect(x, -h, 1, h, WOOD[2]); };

export const PROPS = {
  dozer: { back(s) { // the hammock
    post(s, 6, 44); post(s, 74, 44); const down = s.hit >= 0;
    for (let x = 0; x <= 62; x += 2) { const y = down ? -3 - Math.max(0, 14 - x) * 1.6 : -36 + Math.sin(x / 62 * Math.PI) * 20 + Math.round(Math.sin(s.t * 1.3)); if (down && x > 14) break; s.rect(11 + x, y - 1, 2, 7, INK); s.rect(11 + x, y, 2, 5, Math.floor(x / 6) % 2 ? '#7f9ee0' : '#fff6dc'); }
    if (!down) { s.disc(24, -35, 6, INK); s.disc(24, -35, 5, '#e08fb0'); s.disc(23, -36, 2, '#f7bfd4'); } else bits(s, ['#7f9ee0', '#fff6dc', '#e08fb0']);
  } },
  pip: { back(s) { // a lily pad stage, with the choir
    s.rect(-110, -5, 220, 46, '#1f7f93'); s.rect(-110, -5, 220, 1, '#a6e4e8'); for (let k = 0; k < 12; k++) s.rect((k * 23 + s.t * 5) % 226 - 112, -2 + k * 5 % 28, 12, 1, '#7fd0d8');
    s.rect(-72, -2, 60, 6, INK); s.rect(-71, -2, 58, 5, '#2c8f52'); s.rect(-68, -3, 52, 3, '#58b867');
    for (const [k, x] of [8, 74].entries()) { const y = s.hit >= 0 ? Math.round(Math.sin(s.t * 14 + k) * 2) - 1 : 0; s.rect(x - 9, y - 1, 20, 5, INK); s.rect(x - 8, y - 1, 18, 4, '#3aa75c'); s.rect(x - 4, y - 8, 10, 7, INK); s.rect(x - 3, y - 7, 8, 6, '#58b947'); s.rect(x - 4, y - 11, 3, 4, '#fdf8ee'); s.rect(x + 3, y - 11, 3, 4, '#fdf8ee'); s.rect(x - 3, y - 10, 1, 2, INK); s.rect(x + 4, y - 10, 1, 2, INK); s.rect(x - 1, y - 4, 4, s.hit >= 0 ? 3 : 1, '#8a2438'); }
    if (s.hit >= 0 && s.hit < 1.1) for (let k = 0; k < 26; k++) { const a = (k / 25 - 0.5) * 2.6, v = 60 + k * 13 % 40; s.rect(LANDING + Math.sin(a) * v * s.hit * 1.1, -Math.cos(a) * v * s.hit * 1.9 + s.hit * s.hit * 130, 3, 4, k % 3 ? '#8fdcff' : '#ffffff'); }
  } },
  zuzu: { front(s) { // four tiles in the air, until there is a fifth
    const down = s.hit >= 0;
    for (let k = 0; k < 4; k++) {
      if (down) { const f = Math.min(1, s.hit / 0.5); s.block(-78 + k * 22 + f * (k % 2 ? 4 : -6), -13 - (1 - f) * 40, k, 13); continue; }
      const f = (s.t * 0.55 + k / 4) % 1, up = f < 0.8, x = up ? -62 + f / 0.8 * 36 : -26 - (f - 0.8) / 0.2 * 36, y = up ? -30 - Math.sin(f / 0.8 * Math.PI) * 44 : -30; s.block(x - 6, y - 6, k, 13);
    }
    if (!down) { for (const [x, c] of [[34, '#ffd23d'], [42, '#ffe88a'], [50, '#ffd23d']]) { s.rect(x - 1, -10, 7, 10, INK); s.rect(x, -9, 5, 8, c); s.rect(x + 1, -11, 2, 2, WOOD[1]); } } else bits(s, ['#ffd23d', '#ffe88a', '#c98a10'], 10);
  } },
  tango: {
    back(s) {
      s.rect(-110, -1, 220, 5, '#7a4522'); s.rect(-110, -1, 220, 1, '#c98a4a');
      if (!s.dark) for (let y = -110; y < 0; y += 2) { const f = (y + 110) / 110, w = 5 + f * 22, x = 40 - f * 84; for (let q = -w; q < w; q += 4) s.rect(x + q + (y / 2 & 1) * 2, y, 2, 1, '#fff6c8b0'); }
      if (s.hit < 0) { s.rect(34, -112, 14, 10, INK); s.rect(35, -111, 12, 8, '#5a5470'); s.rect(37, -104, 8, 3, '#fff6c8'); } else bits(s, ['#5a5470', '#fff6c8', '#c9cfdd'], 10);
    },
    front(s) { for (const side of [-1, 1]) for (let k = 0; k < 5; k++) { const x = side < 0 ? -112 + k * 8 : 104 - k * 8, low = 104 - k * k * 3; s.rect(x, -118, 8, low, k % 2 ? '#a82430' : '#c9343c'); s.rect(x, -118, 2, low, '#e8605a'); s.rect(x, -118 + low - 3, 8, 3, GOLD[0]); } },
  },
  boomer: { back(s) { // the collection, in rows
    for (let k = 0; k < 9; k++) { const x = -2 + k * 11, y = -5 - (k % 3 === 1 ? 1 : 0); if (s.hit >= 0 && x > LANDING - 22 && x < LANDING + 18) continue; s.rect(x - 1, y - 1, 9, 7, INK); s.rect(x, y, 7, 5, ['#98a1ae', '#8fa4b8', '#a99a8a'][k % 3]); s.rect(x, y, 6, 1, '#d3dae6'); }
  } },
  prisma: { back(s) { // the easel
    if (s.hit < 0) {
      for (const [a, b] of [[24, 18], [60, 66]]) for (let y = 0; y < 56; y += 2) s.rect(a + (b - a) * y / 56, -56 + y, 3, 2, WOOD[1]);
      s.rect(20, -62, 46, 44, INK); s.rect(21, -61, 44, 42, GOLD[0]); s.rect(23, -59, 40, 38, '#6a2f98'); for (let k = 0; k < 9; k++) s.rect(25 + k * 17 % 34, -56 + k * 11 % 32, 4, 4, ['#f07ad2', '#9be07a', '#ffd24a'][k % 3]);
      if (s.t % 2.6 < 2.2) { s.rect(36, -44, 4, 4, '#fdf8ee'); s.rect(48, -44, 4, 4, '#fdf8ee'); s.rect(37, -43, 2, 2, INK); s.rect(49, -43, 2, 2, INK); } // she is in there somewhere
    } else bits(s, ['#f07ad2', '#9be07a', '#ffd24a', '#6a2f98', GOLD[0]], 18);
    for (const [k, c] of ['#f07ad2', '#9be07a', '#ffd24a'].entries()) { s.rect(-20 + k * 10, -8, 8, 8, INK); s.rect(-19 + k * 10, -7, 6, 6, '#c9cfdd'); s.rect(-19 + k * 10, -7, 6, 2, c); }
  } },
  snaps: { front(s) { // up to the chin in the swamp
    s.rect(-110, -20, 220, 70, '#1f3a2c'); s.rect(-110, -20, 220, 2, '#7f9a4a'); for (let k = 0; k < 14; k++) s.rect((k * 19 + s.t * 4) % 226 - 112, -15 + k * 7 % 34, 14, 1, '#4f7a4a');
    for (const x of [-96, 88]) for (let k = 0; k < 4; k++) { s.rect(x + k * 4, -52 + k * 5, 2, 36 - k * 5, '#4f7a2a'); if (k % 2) { s.rect(x + k * 4 - 1, -58 + k * 5, 4, 9, '#6d3f1a'); } }
    if (s.hit < 0) { s.rect(20 + Math.sin(s.t) * 5, -28, 20, 9, INK); s.rect(21 + Math.sin(s.t) * 5, -27, 18, 7, '#a9b0bf'); } // that is not a fish
    else if (s.hit < 1) for (let k = 0; k < 20; k++) { const a = (k / 19 - 0.5) * 2.4, v = 50 + k * 13 % 36; s.rect(LANDING + Math.sin(a) * v * s.hit, -20 - Math.cos(a) * v * s.hit * 1.8 + s.hit * s.hit * 120, 3, 3, k % 2 ? '#7f9a4a' : '#c4d88a'); }
  } },
  jinx: { back(s) { // the trophy
    s.rect(28, -16, 28, 17, INK); s.rect(29, -15, 26, 15, '#7c2a4a'); s.rect(29, -15, 26, 3, '#b8434e');
    if (s.hit >= 0) return bits(s, GOLD, 18);
    s.rect(36, -21, 12, 5, INK); s.rect(37, -21, 10, 4, WOOD[0]); s.rect(40, -28, 4, 7, GOLD[1]); s.rect(31, -48, 22, 13, INK); s.rect(32, -47, 20, 11, GOLD[0]); s.rect(34, -37, 16, 5, INK); s.rect(35, -37, 14, 4, GOLD[0]); s.rect(37, -33, 10, 5, INK); s.rect(38, -33, 8, 4, GOLD[1]); s.rect(33, -46, 3, 9, GOLD[2]); s.rect(41, -45, 2, 7, '#fff6dc'); s.rect(40, -44, 1, 1, '#fff6dc');
    for (let k = 0; k < 5; k++) if (Math.floor(s.t * 3 + k * 1.7) % 4 === 0) { const x = 30 + k * 13 % 24, y = -50 + k * 9 % 20; s.rect(x - 2, y, 5, 1, '#fffdf0'); s.rect(x, y - 2, 1, 5, '#fffdf0'); }
  } },
  mossgrin: { back(s) { for (const [x, y, c] of [[-86, 0, 0], [-68, 0, 1], [-50, 0, 2], [-77, 1, 3], [-59, 1, 0], [52, 0, 2], [70, 0, 3], [61, 1, 1]]) s.block(x, -17 - y * 17, c, 17, true); } },
  eyes: { back(s) { // somebody up there is awake
    if (s.eyes < 0) return; const open = Math.min(1, s.eyes / 0.35), h = Math.max(1, Math.round(open * 8 * (s.t % 4.3 < 0.12 ? 0.2 : 1)));
    for (const x of [22, 58]) { s.rect(x - 4, -62 - h / 2 - 4, 26, h + 8, '#ff7a2a30'); s.rect(x, -62 - h / 2, 18, h, '#ffd23d'); if (h > 4) s.rect(x + 6, -62 - h / 2 + 1, 6, h - 2, '#fff6c8'); }
  } },
  summit: { back(s) { for (let k = 0; k < 7; k++) s.block(-104 + k * 17 + (k > 1 ? 74 : 0), -15, k % 4, 15, true); } },
};
