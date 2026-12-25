// Jungle: how each name is lettered. Letters are 10 x 10, drawn by src/client/nameplate.js.
//   dy    (i, n): how far down letter i of n sits
//   fill  (x, y, i, n, X): color of one pixel. x, y inside the letter, X along the whole name. null cuts it out
//   deep  how thick the letters are, 2 unless given
//   extra (r, w, at): anything on top. r(x, y, w, h, color), w: width of the name, at(i): left edge of letter i
//   edge, ribbon: color of the side of the letters, and [background, letters] of the animal's ribbon
const cross = (r, x, y, c) => { r(x - 2, y, 5, 1, c); r(x, y - 2, 1, 5, c); r(x - 1, y - 1, 3, 3, c); };
const zee = (r, x, y, n, c) => { r(x, y, n, 1, c); r(x, y + n - 1, n, 1, c); for (let k = 1; k < n - 1; k++) r(x + n - 1 - k, y + k, 1, 1, c); };

export const NAMES = {
  // Nodding off, letter by letter.
  dozer: { edge: '#76582f', ribbon: ['#4a4468', '#f3d9e6'], dy: (i) => [0, 0, 1, 2, 4][i], fill: (x, y) => (y < 4 ? '#f4dfb8' : y < 7 ? '#d9ba8a' : '#b6925f'),
    extra: (r, w) => { zee(r, w - 6, -3, 5, '#cfe0ff'); zee(r, w + 1, -7, 4, '#cfe0ff'); } },
  // Every other letter in mid-hop.
  pip: { edge: '#1f6a1c', ribbon: ['#0f6a5c', '#d8ffb0'], dy: (i) => (i % 2 ? -3 : 1), fill: (x, y, i) => ((x * 3 + y * 5 + i) % 13 === 0 && y > 2 ? '#4aa835' : y < 3 ? '#d8ff9a' : y < 7 ? '#8fe85f' : '#5fc442'),
    extra: (r, w, at) => { for (const x of [at(1) - 1, at(1) + 10]) { r(x, 10, 1, 2, '#a6f0ff'); } r(at(0) + 2, -2, 2, 1, '#ffffff'); } },
  // A ringed tail, and not one letter standing still.
  zuzu: { edge: '#6b4a08', ribbon: ['#2a2434', '#ffe14a'], dy: (i) => [1, -2, 2, -1][i], fill: (x, y, i, n, X) => ((X + y) % 8 < 3 ? '#3a3348' : y < 5 ? '#fff0a0' : '#f7c928') },
  // A beak: yellow, orange, and black at the very tip. On an arch, with footlights.
  tango: { edge: '#8a2c08', ribbon: ['#b3232e', '#fff0c0'], dy: (i, n) => Math.round((i - (n - 1) / 2) ** 2 * 0.9) - 1, fill: (x, y, i, n, X) => { const q = X + y * 0.6; return q > 48 ? (y < 3 ? '#a29dcc' : '#5f5a8c') : q > 34 ? (y < 3 ? '#ff8f6a' : '#e8452a') : q > 17 ? (y < 3 ? '#ffc46a' : '#ff8a2a') : y < 3 ? '#fff3a8' : '#ffd23d'; },
    extra: (r, w, at) => { cross(r, at(0) - 1, 1, '#fffdf0'); cross(r, w + 1, -1, '#fffdf0'); } },
  // Heavy enough to crack the ground.
  boomer: { edge: '#3b557c', ribbon: ['#24415f', '#d8ecff'], deep: 5, dy: () => 0, fill: (x, y, i) => ((x * 7 + y * 11 + i * 5) % 29 === 0 ? '#7f9cc4' : y < 2 ? '#eef7ff' : y < 6 ? '#b9d4f0' : '#94b4dc'),
    extra: (r, w, at) => { for (const i of [1, 4]) { const x = at(i) + 5; r(x, 0, 1, 2, '#3b557c'); r(x + 1, 2, 1, 2, '#3b557c'); r(x - 1, 4, 2, 1, '#3b557c'); } } },
  // No two letters agree on a color.
  prisma: { edge: '#5a1a68', ribbon: ['#2c1450', '#ffd9f0'], dy: (i) => [0, 1, 0, -1, 0, 1][i], fill: (x, y, i) => { const h = [['#ff9ae0', '#e04fb8'], ['#ffe88a', '#f0a82a'], ['#c4ff9a', '#62c24a'], ['#a0f4ff', '#35b0d0'], ['#d0b8ff', '#8a5ee8'], ['#ffb39a', '#f0603a']]; return h[(i + (x + y > 10 ? 1 : 0)) % 6][x + y > 9 && x + y < 12 ? 0 : y < 4 ? 0 : 1]; },
    extra: (r, w, at) => { cross(r, at(3) + 10, -2, '#ffffff'); } },
  // Something has bitten the bottom off. It was him.
  snaps: { edge: '#2f4a14', ribbon: ['#7c2028', '#fff6dc'], dy: () => 0, fill: (x, y, i) => (y > 7 && (x + (y === 9 ? 0 : 0)) % 4 >= (y === 9 ? 1 : 3) ? null : y < 2 ? '#e4f08a' : (x + (y >> 1) * 2) % 4 === 0 && y % 2 ? '#6f9a34' : y < 6 ? '#b2d052' : '#8cb23e'),
    extra: (r, w) => { for (let x = 1; x < w - 2; x += 5) { r(x, 14, 4, 1, '#fffaf0'); r(x + 0.5, 13, 3, 1, '#fffaf0'); r(x + 1, 12, 2, 1, '#fffaf0'); } } },
  // Crowned, spotted and clawed.
  jinx: { edge: '#8a3a08', ribbon: ['#4a1238', '#ffd23d'], dy: (i) => [0, 1, 0, 1][i], fill: (x, y, i, n, X) => { const q = (X - y * 0.7 + 60) % 18; return q < 1.6 ? null : (x * 5 + y * 3 + i * 4) % 17 < 2 ? '#a8480f' : y < 3 ? '#ffe9a0' : y < 7 ? '#ffbe3d' : '#f08f24'; },
    extra: (r, w, at) => { const x = at(1); r(x, -5, 11, 4, '#1e1728'); r(x + 1, -3, 9, 2, '#ffd23d'); for (const k of [1, 5, 9]) { r(x + k - 1, -7, 3, 4, '#1e1728'); r(x + k, -6, 1, 4, '#ffe98a'); } r(x + 5, -3, 1, 1, '#e5473f'); } },
  // Carved, cracked and overgrown.
  mossgrin: { edge: '#3c414c', ribbon: ['#171420', '#ff9a2e'], deep: 3, dy: (i) => [0, 1, 0, 0, 1, 0, 1, 0][i], fill: (x, y, i) => { const drip = [3, 2, 4, 2, 3, 4, 2, 3][(x + i * 3) % 8]; return y < drip - 1 ? (x % 3 ? '#8fd05a' : '#b8ec7a') : y < drip ? '#4a8a3c' : (x * 5 + y * 7 + i) % 19 === 0 ? '#6d7683' : y < 6 ? '#c3cad5' : '#99a2af'; },
    extra: (r, w, at) => { const x = at(5) + 6; r(x, 4, 1, 2, '#4a505c'); r(x - 1, 6, 1, 2, '#4a505c'); r(x, 8, 1, 2, '#4a505c'); } },
};
