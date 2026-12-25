// Jungle: the play mat under each character's tiles. 128 art pixels wide, 16 to a tile, and dark enough that every tile
// stands out on it. d: { W, H, r(x, y, w, h, color), disc(x, y, radius, color), c: { deep, low, mid, high } }, where c runs from the
// mat's own dark color toward the character's.
const TAU = Math.PI * 2;
const line = (d, x0, y0, x1, y1, w, c) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k++) d.r(x0 + (x1 - x0) * k / n - w / 2, y0 + (y1 - y0) * k / n - w / 2, w, w, c); };
const ring = (d, x, y, r, w, c) => { for (let a = 0; a < TAU; a += 0.7 / r) d.r(x + Math.cos(a) * r - w / 2, y + Math.sin(a) * r - w / 2, w, w, c); };
const star = (d, x, y, r, c) => { for (let j = -r; j <= r; j++) { const w = r - Math.abs(j); d.r(x - w / 2.6, y + j, w / 1.3 + 1, 1, c); d.r(x + j, y - w / 2.6, 1, w / 1.3 + 1, c); } };

export const MATS = {
  // A patchwork quilt: moons, stars and a very large Z.
  dozer(d) {
    const { W, H, r, disc, c } = d;
    for (let y = 0, j = 0; y < H; y += 32, j++) for (let x = 0, i = 0; x < W; x += 32, i++) {
      r(x, y, 32, 32, (i + j) % 2 ? c.deep : c.low); for (let k = 2; k < 30; k += 4) { r(x + k, y + 1, 2, 1, c.mid); r(x + 1, y + k, 1, 2, c.mid); }
      const m = (i + j * 2) % 4; if (m === 0) { disc(x + 17, y + 17, 7, c.mid); disc(x + 20, y + 14, 6, (i + j) % 2 ? c.deep : c.low); } if (m === 2) star(d, x + 17, y + 17, 6, c.mid);
    }
    for (const [x, y, z] of [[34, 70, 10], [70, 42, 6], [92, 22, 4]]) { r(x, y, z * 4, z, c.high); r(x, y + z * 4, z * 4, z, c.high); for (let k = 0; k < z * 4; k++) r(x + z * 3 - k * 0.75, y + z + k * 0.75, z, 1, c.high); }
  },
  // Rings in the water, and pads to hop between.
  pip(d) {
    const { W, H, r, disc, c } = d;
    for (const [x, y, n] of [[64, 78, 6], [14, 170, 4], [118, 20, 3]]) for (let k = 1; k <= n; k++) ring(d, x, y, k * 14, 2, k % 2 ? c.low : c.mid);
    const pad = (x, y, R, a, f) => { disc(x, y + 2, R, c.deep); disc(x, y, R, f); for (let k = 0; k < R + 1; k++) for (let q = -k * 0.35; q <= k * 0.35; q++) r(x + Math.cos(a) * k - Math.sin(a) * q, y + Math.sin(a) * k + Math.cos(a) * q, 1.5, 1.5, c.deep); for (let v = 1; v < 7; v++) line(d, x, y, x + Math.cos(a + v * TAU / 7) * R * 0.75, y + Math.sin(a + v * TAU / 7) * R * 0.75, 1, c.low); };
    pad(64, 78, 25, -0.7, c.high); pad(22, 34, 13, 0.6, c.mid); pad(106, 128, 15, 2.4, c.mid); pad(24, 142, 10, 4, c.mid); pad(104, 52, 9, 1.4, c.mid);
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8; disc(64 + Math.cos(a) * 7, 78 + Math.sin(a) * 7, 4, d.mix('#ff9ac4', 0.62)); } disc(64, 78, 4, d.mix('#ffe08a', 0.7));
  },
  // A ringed tail, wound up tight.
  zuzu(d) {
    const { W, H, r, disc, c } = d;
    for (let y = -16; y < H + 16; y += 16) for (let x = 0; x < W; x++) { const z = Math.abs(x % 16 - 8); r(x, y + z, 1, 4, c.low); }
    let far = 0; for (let a = 0.6; a < TAU * 3.2; a += 0.006) { const R = 5 + a * 3.1, dark = Math.floor(far / 15) % 2; far += R * 0.006; for (let q = -6; q <= 6; q++) r(64 + Math.cos(a) * (R + q), 82 + Math.sin(a) * (R + q), 1, 1, Math.abs(q) > 5 ? c.deep : dark ? c.low : c.high); }
    disc(64, 82, 5, c.mid);
  },
  // Curtain up.
  tango(d) {
    const { W, H, r, disc, c } = d;
    for (let k = 0; k < 18; k++) { const a = k * TAU / 18; for (let q = 12; q < 200; q++) if (k % 2) r(64 + Math.cos(a) * q - q * 0.08, 74 + Math.sin(a) * q - q * 0.08, q * 0.17 + 1, q * 0.17 + 1, c.low); }
    disc(64, 74, 34, c.deep); ring(d, 64, 74, 34, 3, c.mid); for (let k = 0; k < 16; k++) disc(64 + Math.cos(k * TAU / 16) * 34, 74 + Math.sin(k * TAU / 16) * 34, 2.5, k % 2 ? c.high : d.mix('#ffe08a', 0.6));
    disc(58, 68, 15, c.high); for (let k = 0; k < 26; k++) r(64 + k, 62 + k * k * 0.018, 2, 16 - k * 0.5, k > 18 ? c.mid : d.mix('#ffb14a', 0.62)); disc(57, 64, 4, c.deep); disc(56, 63, 1.5, d.mix('#ffffff', 0.7)); // a beak like that needs no name under it
    for (const side of [0, 1]) for (let k = 0; k < 4; k++) { const h = H - k * k * 12; r(side ? W - (k + 1) * 6 : k * 6, 0, 6, h, d.mix(k % 2 ? '#8a1c28' : '#b02c34', 0.42)); r(side ? W - (k + 1) * 6 : k * 6, h - 3, 6, 3, d.mix('#f0b52e', 0.5)); }
  },
  // Tracks. Nobody else leaves tracks like that.
  boomer(d) {
    const { W, H, r, disc, c } = d;
    for (let k = 0; k < 60; k++) r(k * 53 % W, k * 37 % H, 3 + k % 4, 1, c.low);
    const foot = (x, y, z, f) => { disc(x, y, 15 * z, f); disc(x, y + 1, 11 * z, c.deep); disc(x, y + 1, 9 * z, f); for (const [a, b] of [[-9, -11], [0, -14], [9, -11]]) { disc(x + a * z, y + b * z, 4.6 * z, f); disc(x + a * z, y + b * z - z, 2.6 * z, c.deep); } for (let k = -2; k < 3; k++) line(d, x - 6 * z, y + k * 3 * z, x + 6 * z, y + k * 3 * z + 2 * z, 1, c.deep); };
    foot(28, 176, 0.9, c.low); foot(96, 146, 0.9, c.low); foot(100, 24, 0.9, c.low); foot(20, 46, 0.7, c.low); foot(62, 88, 2.1, c.mid);
  },
  // Scales that change color while you look for her.
  prisma(d) {
    const { W, H, r, disc, c } = d, hues = ['#f07ad2', '#6fe0e8', '#ffd24a', '#9be07a', '#a98af0'];
    for (let y = -8, j = 0; y < H + 16; y += 8, j++) for (let x = -8 + (j % 2) * 8; x < W + 8; x += 16) { const far = Math.hypot(x - 64, y - 78), h = hues[Math.floor((far + 400) / 24) % 5]; disc(x, y, 8, c.deep); disc(x, y - 1, 7, d.mix(h, 0.17 + (j % 3) * 0.03)); r(x - 3, y - 6, 6, 1, d.mix(h, 0.36)); }
    disc(64, 78, 26, c.deep); for (const [R, k] of [[24, 0], [19, 1], [14, 2], [10, 3]]) disc(64, 78, R, d.mix(hues[k], 0.5)); disc(64, 78, 6, c.deep); disc(61, 75, 2, d.mix('#ffffff', 0.8)); // the eye
  },
  // You are playing inside his mouth.
  snaps(d) {
    const { W, H, r, disc, c } = d;
    for (let y = 20; y < H; y += 13) for (let x = 0; x < W; x += 2) r(x, y + Math.sin(x * 0.12 + y) * 2, 2, 1, c.low);
    const tooth = (x, w, h, up) => { for (let k = 0; k < h; k++) { const q = w * (1 - k / h); r(x - q / 2, up ? H - 1 - k : k, q, 1, k > h - 3 ? d.mix('#fdf8ee', 0.66) : d.mix('#e9dfc8', 0.44)); } };
    r(0, 0, W, 5, d.mix('#c9343c', 0.42)); r(0, H - 5, W, 5, d.mix('#c9343c', 0.42)); for (let k = 0; k < 8; k++) { tooth(8 + k * 16, 15, k % 2 ? 17 : 25, false); tooth(8 + k * 16, 15, k % 2 ? 22 : 15, true); }
    for (const x of [40, 88]) { disc(x, 82, 15, c.mid); disc(x, 84, 11, d.mix('#f4ff9a', 0.52)); r(x - 1.5, 74, 4, 20, c.deep); r(x - 16, 68, 32, 7, c.mid); } for (const x of [57, 69]) disc(x, 112, 2.5, c.mid);
  },
  // Rosettes, a crown, and a warning.
  jinx(d) {
    const { W, H, r, disc, c } = d;
    for (let y = 8, j = 0; y < H + 12; y += 23, j++) for (let x = 6 + (j % 2) * 15; x < W + 10; x += 30) for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + j * 0.7 + x; if (k === 2 && j % 2) continue; disc(x + Math.cos(a) * 7, y + Math.sin(a) * 6, 3.4, c.low); }
    for (let k = 0; k < 4; k++) for (let q = 0; q < 118; q++) { const w = Math.sin(q / 118 * Math.PI) * 5; r(16 + k * 21 + q * 0.42 - w / 2, 24 + q + (k % 2) * 7, w + 1, 1, c.deep); if (w > 2) r(16 + k * 21 + q * 0.42 - w / 2 - 1, 24 + q + (k % 2) * 7, 1.5, 1, c.high); }
    r(36, 86, 56, 20, c.deep); r(38, 88, 52, 15, d.mix('#ffb83d', 0.62)); for (const [x, h] of [[38, 15], [59, 23], [80, 15]]) for (let k = 0; k < h; k++) r(x + 5 - (1 - k / h) * 5, 88 - k, (1 - k / h) * 10 + 1, 1, d.mix('#ffb83d', 0.62)); r(38, 98, 52, 2, c.deep); for (const [x, f] of [[46, '#e5473f'], [62, '#5cc0ff'], [78, '#e5473f']]) { r(x, 91, 5, 5, d.mix(f, 0.7)); }
  },
  // Carved so long ago that he has forgotten what it says.
  mossgrin(d) {
    const { W, H, r, disc, c } = d;
    for (let y = 0, j = 0; y < H; y += 24, j++) for (let x = -(j % 2) * 20; x < W; x += 40) { r(x, y, 39, 23, c.low); r(x, y, 39, 1, c.mid); r(x, y + 22, 39, 1, c.deep); r(x + 38, y, 1, 23, c.deep); }
    ring(d, 64, 82, 44, 3, c.mid); ring(d, 64, 82, 37, 1, c.mid); for (let k = 0; k < 12; k++) { const a = k * TAU / 12, x = 64 + Math.cos(a) * 52, y = 82 + Math.sin(a) * 52; r(x - 3, y - 3, 7, 2, c.mid); r(x - 3, y + (k % 3), 2, 4, c.mid); if (k % 2) r(x + 2, y, 2, 4, c.mid); }
    for (const x of [44, 72]) { r(x - 2, 68, 16, 12, c.deep); r(x, 71, 12, 6, d.mix('#ff9a2e', 0.62)); r(x + 4, 72, 4, 4, d.mix('#fff0a8', 0.75)); } r(46, 94, 36, 10, c.deep); for (let k = 0; k < 6; k++) r(47 + k * 6, 95, 5, 8, c.mid);
    for (let k = 0; k < 40; k++) r(k * 29 % W, (k % 2 ? 0 : H - 14) + k * 7 % 14, 5, 2, d.mix('#4a7a4a', 0.34)); // moss at the edges
  },
};
