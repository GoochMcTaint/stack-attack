// Jungle: backgrounds. Shapes are drawn at any size; src/client/backdrop.js turns them into pixel art.
// Every scene gets (g, W, H, u, t): canvas, size, 1% of the longer side, and the stage's colors.
import { box, oval } from '../../client/sprites.js';

const poly = (g, pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
const rnd = (k) => { const v = Math.sin(k * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };

const hills = (g, W, H, y, amp, step, col, seed) => {
  g.fillStyle = col; g.beginPath(); g.moveTo(-10, H);
  for (let x = -10, k = seed; x <= W + step; x += step, k++) {
    const top = y - amp * (0.4 + 0.6 * Math.abs(Math.sin(k * 2.4)));
    g.quadraticCurveTo(x + step * 0.1, top, x + step / 2, top); g.quadraticCurveTo(x + step * 0.9, top, x + step, y);
  }
  g.lineTo(W + 10, H); g.fill();
};
const leaf = (g, x, y, len, rot, a, b) => {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = a; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.45, -len * 0.3, len, 0); g.quadraticCurveTo(len * 0.45, len * 0.3, 0, 0); g.fill();
  g.fillStyle = b; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.45, len * 0.3, len, 0); g.quadraticCurveTo(len * 0.5, len * 0.03, 0, 0); g.fill();
  g.restore();
};
const ripples = (g, W, H, u, y, col) => { for (let k = 0; k < 9; k++) box(g, (k * 37 % 100) / 100 * W, y + H * (0.03 + (k % 4) * 0.035), u * 7, u * 0.5, u * 0.25, col); };

export const SCENES = {
  pond(g, W, H, u, t) {
    hills(g, W, H, H * 0.56, u * 11, u * 17, t.far, 1); hills(g, W, H, H * 0.66, u * 10, u * 12, t.near, 4);
    g.fillStyle = t.ground; g.fillRect(0, H * 0.74, W, H); ripples(g, W, H, u, H * 0.74, '#7fd4d2');
    for (const [x, y, s] of [[0.3, 0.84, 1], [0.62, 0.8, 0.7], [0.72, 0.92, 1.2]]) { oval(g, W * x, H * y, u * 6 * s, u * 1.7 * s, '#2c8f52'); oval(g, W * x, H * y - u * 0.3, u * 5.6 * s, u * 1.4 * s, '#58b867'); for (let k = -1; k < 2; k++) oval(g, W * x + k * u * 1.1 * s, H * y - u * 1.6 * s, u * 0.8 * s, u * 1.6 * s, k ? '#ff9fc4' : '#ffd0e2', k * 0.5); }
  },
  vines(g, W, H, u, t) {
    hills(g, W, H, H * 0.6, u * 14, u * 22, t.far, 2);
    for (let k = 0; k < 7; k++) { const x = W * (k + rnd(k) * 0.6) / 6.5, w = u * (2.5 + rnd(k + 9) * 3); g.fillStyle = k % 2 ? '#8f86a8' : '#7d7597'; g.fillRect(x, 0, w, H); oval(g, x + w / 2, u * 3, u * 11, u * 6, k % 2 ? '#7f9a72' : '#6f8a63'); }
    hills(g, W, H, H * 0.82, u * 7, u * 15, t.near, 3); g.fillStyle = t.ground; g.fillRect(0, H * 0.86, W, H);
    g.lineCap = 'round';
    for (let k = 0; k < 5; k++) { const x = W * k / 4.5, s = u * (10 + rnd(k + 3) * 12); g.strokeStyle = '#4f6b43'; g.lineWidth = u * 0.7; g.beginPath(); g.moveTo(x, -5); g.bezierCurveTo(x + u * 4, s * 1.8, x + W / 4.5 - u * 4, s * 1.8, x + W / 4.5, -5); g.stroke(); for (let q = 1; q < 6; q++) { const f = q / 6; leaf(g, x + f * W / 4.5, s * 1.35 * 4 * f * (1 - f), u * 3, 1.2 + (q % 2) * 0.8, '#7fa968', '#5c8a4c'); } }
  },
  baobab(g, W, H, u, t) {
    hills(g, W, H, H * 0.66, u * 6, u * 26, t.far, 1); g.fillStyle = t.near; g.fillRect(0, H * 0.7, W, H);
    for (const [x, s] of [[0.12, 1.1], [0.5, 0.6], [0.86, 0.95]]) {
      const X = W * x, Y = H * 0.76, c = s < 0.8 ? '#a8582f' : '#6d3320', w = u * 6 * s, h = u * 30 * s;
      poly(g, [[X - w, Y], [X - w * 0.72, Y - h * 0.7], [X - w * 2, Y - h], [X - w * 0.3, Y - h * 0.82], [X, Y - h * 1.1], [X + w * 0.3, Y - h * 0.82], [X + w * 2, Y - h], [X + w * 0.72, Y - h * 0.7], [X + w, Y]], c);
      for (const [a, b, r] of [[-2, -1, 1], [0, -1.12, 1.2], [2, -1, 1]]) oval(g, X + w * a, Y + h * b, w * 1.3 * r, w * 0.6 * r, s < 0.8 ? '#b3a03a' : t.leaf[0]);
    }
    hills(g, W, H, H * 0.86, u * 4, u * 18, t.ground, 5);
    for (let k = 0; k < 26; k++) leaf(g, W * rnd(k + 40), H * (0.86 + rnd(k) * 0.13), u * 4, -1.9 + rnd(k + 7) * 0.7, '#c9a93a', '#a5842a');
  },
  canopy(g, W, H, u, t) {
    for (let k = 0; k < 6; k++) { const x = W * rnd(k + 2), y = H * (0.1 + rnd(k + 20) * 0.32); for (let q = -1; q < 2; q++) oval(g, x + q * u * 4, y + Math.abs(q) * u, u * 5, u * 2.6, '#ffffff'); }
    for (const [y, c, s] of [[0.6, t.far, 1], [0.72, t.near, 5], [0.86, t.ground, 9]]) { for (let x = -u * 4, k = s; x < W + u * 8; x += u * 8, k++) oval(g, x, H * y + rnd(k) * u * 6, u * 8, u * 8, c); g.fillStyle = c; g.fillRect(0, H * y + u * 5, W, H); }
    for (let k = 0; k < 14; k++) oval(g, W * rnd(k + 60), H * (0.76 + rnd(k + 70) * 0.2), u * 1.1, u * 1.1, k % 2 ? '#ffb52e' : '#f0523a');
  },
  falls(g, W, H, u, t) {
    hills(g, W, H, H * 0.5, u * 14, u * 20, t.far, 6);
    poly(g, [[-5, H * 0.3], [W * 0.3, H * 0.34], [W * 0.38, H * 0.8], [-5, H * 0.8]], t.near); poly(g, [[W + 5, H * 0.26], [W * 0.68, H * 0.32], [W * 0.6, H * 0.8], [W + 5, H * 0.8]], '#3f6f86');
    g.fillStyle = '#d8f4ff'; g.fillRect(W * 0.3, H * 0.34, W * 0.38, H * 0.46); g.fillStyle = '#a6dcf2'; for (let k = 0; k < 9; k++) g.fillRect(W * (0.32 + rnd(k) * 0.34), H * (0.35 + rnd(k + 5) * 0.12), Math.max(2, u * 0.7), H * (0.2 + rnd(k + 8) * 0.22));
    g.fillStyle = t.ground; g.fillRect(0, H * 0.78, W, H); for (let k = 0; k < 9; k++) oval(g, W * (0.28 + k * 0.052), H * 0.79, u * 4, u * 2.6, '#f4fcff'); ripples(g, W, H, u, H * 0.8, '#8fd3ec');
    oval(g, W * 0.12, H * 0.33, u * 9, u * 3.5, '#3f8a68'); oval(g, W * 0.86, H * 0.3, u * 10, u * 3.5, '#357a5c');
  },
  flowers(g, W, H, u, t) {
    for (let k = 0; k < 40; k++) oval(g, W * rnd(k), H * 0.5 * rnd(k + 30), u * 0.3, u * 0.3, '#fff');
    hills(g, W, H, H * 0.62, u * 12, u * 19, t.far, 3); hills(g, W, H, H * 0.74, u * 9, u * 14, t.near, 7); g.fillStyle = t.ground; g.fillRect(0, H * 0.82, W, H);
    for (let k = 0; k < 9; k++) { const x = W * (k + 0.5) / 9, y = H * (0.62 + rnd(k + 4) * 0.2), r = u * (2.6 + rnd(k) * 2.6); g.strokeStyle = '#35b89a'; g.lineWidth = u * 0.7; g.beginPath(); g.moveTo(x, H); g.quadraticCurveTo(x + u * 2, (y + H) / 2, x, y); g.stroke(); for (let q = 0; q < 6; q++) oval(g, x + Math.cos(q * 1.047) * r, y + Math.sin(q * 1.047) * r, r * 0.72, r * 0.72, ['#ff6fc4', '#ffb14a', '#6fe0e8'][k % 3]); oval(g, x, y, r * 0.6, r * 0.6, '#fff0a8'); }
  },
  swamp(g, W, H, u, t) {
    hills(g, W, H, H * 0.6, u * 10, u * 13, t.far, 2);
    for (const [x, s] of [[0.1, 1], [0.38, 0.6], [0.66, 0.7], [0.92, 1.1]]) { const X = W * x, w = u * 2.6 * s, Y = H * 0.82; g.fillStyle = t.near; g.fillRect(X - w / 2, 0, w, Y - u * 5 * s); for (let k = -3; k < 4; k++) { g.strokeStyle = t.near; g.lineWidth = w * 0.35; g.beginPath(); g.moveTo(X, Y - u * 8 * s); g.quadraticCurveTo(X + k * u * 2 * s, Y - u * 8 * s, X + k * u * 2.4 * s, Y); g.stroke(); } oval(g, X, u * 2, u * 13 * s, u * 6 * s, '#1f3a26'); for (let k = -4; k < 5; k++) { g.fillStyle = '#4f7040'; g.fillRect(X + k * u * 2.2 * s, u * 4, u * 0.5, u * (4 + rnd(k + 9 + x * 10) * 9)); } }
    g.fillStyle = t.ground; g.fillRect(0, H * 0.8, W, H); ripples(g, W, H, u, H * 0.8, '#6f8f45');
    for (let k = 0; k < 12; k++) oval(g, W * rnd(k + 11), H * (0.3 + rnd(k + 21) * 0.5), u * 0.45, u * 0.45, '#f4ff9a');
  },
  temple(g, W, H, u, t) {
    hills(g, W, H, H * 0.64, u * 9, u * 16, t.far, 1);
    const cx = W * 0.5, by = H * 0.8;
    for (let k = 0; k < 6; k++) { const w = u * (54 - k * 8), h = u * 5.4; g.fillStyle = k % 2 ? '#6a2342' : '#5a1c3a'; g.fillRect(cx - w / 2, by - (k + 1) * h, w, h + 1); g.fillStyle = '#8c3450'; g.fillRect(cx - w / 2, by - (k + 1) * h, w, u * 0.7); }
    g.fillStyle = '#471430'; g.fillRect(cx - u * 4, by - u * 32, u * 8, u * 32); for (let k = 0; k < 14; k++) { g.fillStyle = '#7c2a4a'; g.fillRect(cx - u * 4, by - k * u * 2.3, u * 8, u * 0.6); }
    g.fillStyle = '#5a1c3a'; g.fillRect(cx - u * 6, by - u * 41, u * 12, u * 9); g.fillStyle = '#ffb347'; g.fillRect(cx - u * 2, by - u * 38, u * 4, u * 6);
    hills(g, W, H, H * 0.88, u * 7, u * 11, t.near, 6); g.fillStyle = t.ground; g.fillRect(0, H * 0.9, W, H);
    for (const x of [0.14, 0.86]) { g.fillStyle = '#3a1430'; g.fillRect(W * x - u, H * 0.74, u * 2, H * 0.2); oval(g, W * x, H * 0.72, u * 2.6, u * 3.6, '#ff8a2a'); oval(g, W * x, H * 0.73, u * 1.4, u * 2.2, '#ffe07a'); }
  },
  idol(g, W, H, u, t) {
    for (let k = 0; k < 50; k++) oval(g, W * rnd(k), H * 0.45 * rnd(k + 30), u * 0.22, u * 0.22, '#d9c8ff');
    poly(g, [[W * 0.1, H * 0.76], [W * 0.38, H * 0.3], [W * 0.46, H * 0.34], [W * 0.54, H * 0.31], [W * 0.62, H * 0.35], [W * 0.94, H * 0.76]], t.far);
    poly(g, [[W * 0.4, H * 0.31], [W * 0.46, H * 0.35], [W * 0.54, H * 0.32], [W * 0.6, H * 0.36], [W * 0.56, H * 0.5], [W * 0.53, H * 0.42], [W * 0.5, H * 0.62], [W * 0.46, H * 0.44], [W * 0.43, H * 0.5]], '#ff5a2a');
    for (const [x, s] of [[0.08, 1.1], [0.27, 0.7], [0.75, 0.75], [0.94, 1.1]]) { const X = W * x, w = u * 8 * s, h = u * 34 * s, Y = H * 0.86; box(g, X - w / 2, Y - h, w, h, u, '#332c44'); box(g, X - w * 0.62, Y - h - u, w * 1.24, u * 3 * s, u * 0.6, '#443b58'); for (const q of [-1, 1]) box(g, X + q * w * 0.2 - w * 0.12, Y - h * 0.72, w * 0.24, u * 1.3 * s, u * 0.3, '#ff7a3a'); box(g, X - w * 0.28, Y - h * 0.55, w * 0.56, u * 1.2 * s, u * 0.3, '#1a1626'); oval(g, X - w * 0.3, Y - h - u, w * 0.4, u * 1.4 * s, '#3c6e38'); }
    g.fillStyle = t.ground; g.fillRect(0, H * 0.84, W, H);
    g.strokeStyle = '#ff6a2a'; g.lineWidth = u * 0.6; g.lineJoin = 'round'; for (let k = 0; k < 5; k++) { g.beginPath(); let x = W * k / 4.5; g.moveTo(x, H * 0.86); for (let q = 1; q < 5; q++) { x += (rnd(k * 5 + q) - 0.4) * u * 9; g.lineTo(x, H * (0.86 + q * 0.035)); } g.stroke(); }
  },
};

// Foreground plants in the corners, over any scene.
export function FOREGROUND(g, W, H, t) {
  const u = Math.max(W, H) / 100, L = u * 28, [a, b] = t.leaf;
  for (const [x, y, n, from] of [[-u * 2, H + u * 2, 5, -1.55], [W + u * 2, H + u * 2, 5, -3.1], [-u * 2, -u * 2, 3, 0.1], [W + u * 2, -u * 2, 3, 1.9]])
    for (let k = 0; k < n; k++) leaf(g, x, y, L * (0.75 + 0.25 * ((k * 7) % 3) / 2), from + k * 0.36, k % 2 ? a : b, k % 2 ? b : '#00000040');
}

// The path walked between adventure battles. Colors come from the next rival's stage, so it looks like the
// way to their home. far is painted once behind everything; layers scroll at their own speed and repeat
// every W, so shapes may hang over the sides. y is the line the characters walk on.
export const PATH = {
  far(g, W, H, u, t, y) { hills(g, W, H, y - u * 9, u * 9, u * 21, t.far, 2); },
  layers: [
    { speed: 0.3, paint(g, W, H, u, t, y) { // a wall of distant trees
      const n = Math.round(W / (u * 9)); for (let k = 0; k < n; k++) { const x = W * (k + 0.5) / n, r = u * (5.5 + rnd(k + 2) * 2.5); oval(g, x, y - u * (7 + rnd(k) * 5), r, r * 0.85, t.near); }
      g.fillStyle = t.near; g.fillRect(-1, y - u * 8, W + 2, H);
    } },
    { speed: 0.6, paint(g, W, H, u, t, y) { // tall trunks with hanging vines, ferns at their feet
      const n = Math.max(2, Math.round(W / (u * 34)));
      for (let k = 0; k < n; k++) {
        const x = W * (k + 0.3 + rnd(k + 5) * 0.4) / n, w = u * (3.4 + rnd(k) * 1.6);
        poly(g, [[x - w * 0.5, -5], [x + w * 0.5, -5], [x + w * 0.55, y - u * 5], [x + w * 1.1, y], [x - w * 1.1, y], [x - w * 0.55, y - u * 5]], '#5b3f2e'); poly(g, [[x - w * 0.3, -5], [x - w * 0.05, -5], [x - w * 0.1, y - u * 3], [x - w * 0.4, y - u * 2]], '#7a573e');
        for (const [dx, dy, r] of [[-9, 0, 8], [0, 2.5, 10], [9, 0.5, 8]]) oval(g, x + dx * u, dy * u, r * u, u * 5.5, t.leaf[0]);
        g.strokeStyle = '#3f8a4a'; g.lineWidth = u * 0.7; for (const q of [-7, 6]) { g.beginPath(); g.moveTo(x + q * u, u * 4); g.quadraticCurveTo(x + q * u * 1.1, u * 10, x + q * u, u * (13 + rnd(k + q + 9) * 9)); g.stroke(); }
        for (let q = 0; q < 6; q++) leaf(g, x + (q - 2.5) * u * 1.4, y - u * 0.5, u * 7, -2.6 + q * 0.42, q % 2 ? t.leaf[0] : t.leaf[1], '#00000030');
      }
    } },
    { speed: 1, paint(g, W, H, u, t, y) { // the path itself
      g.fillStyle = t.leaf[0]; g.fillRect(-1, y - u * 2.6, W + 2, H);
      const edge = (v, amp, s) => { const n = 12; g.lineTo(0, v); for (let k = 0; k < n; k++) g.quadraticCurveTo(W * (k + 0.5) / n, v + (k % 2 ? amp : -amp) * (0.5 + rnd(k + s) * 0.5) * 2, W * (k + 1) / n, v); };
      const band = (a, b, amp, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, b); edge(a, amp, 1); g.lineTo(W, b); for (let k = 11; k >= 0; k--) g.quadraticCurveTo(W * (k + 0.5) / 12, b + (k % 2 ? amp : -amp), W * k / 12, b); g.fill(); };
      band(y - u * 1.6, y + u * 5.4, u * 0.5, '#7d5630'); band(y - u * 1.1, y + u * 4.5, u * 0.5, '#c2935a');
      for (let k = 0; k < 22; k++) box(g, W * rnd(k + 13), y + u * (rnd(k + 33) * 4.2 - 0.4), u * (1 + rnd(k) * 2.4), u * 0.45, 0, k % 3 ? '#a87a45' : '#deb77c');
      for (let k = 0; k < 9; k++) { const x = W * (k + rnd(k + 3)) / 9, v = y + (k % 2 ? u * 5.6 : -u * 1.4), r = u * (0.7 + rnd(k + 8) * 0.8); oval(g, x, v, r * 1.4, r, '#6f7480'); oval(g, x - r * 0.2, v - r * 0.25, r * 0.9, r * 0.55, '#a3a9b4'); }
      for (let k = 0; k < 26; k++) { const x = W * (k + rnd(k + 50)) / 26, v = k % 2 ? y - u * 1.3 : y + u * (6.2 + rnd(k) * 9); for (const a of [-2, -1.57, -1.1]) leaf(g, x, v, u * 2.6, a, t.leaf[1], '#00000030'); }
      for (let k = 0; k < 12; k++) { const x = W * (k + rnd(k + 90)) / 12, v = k % 3 ? y + u * (7 + rnd(k + 4) * 8) : y - u * 2.2; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) oval(g, x + a * u * 0.7, v + b * u * 0.7, u * 0.6, u * 0.6, ['#ff8fb8', '#ffd24a', '#8fd8ff'][k % 3]); oval(g, x, v, u * 0.5, u * 0.5, '#fff6d0'); }
    } },
    { speed: 1.5, front: true, paint(g, W, H, u, t) { // big leaves passing close by
      const n = Math.max(2, Math.round(W / (u * 30))); for (let k = 0; k < n; k++) for (let q = 0; q < 5; q++) leaf(g, W * (k + rnd(k + 1)) / n, H + u * 3, u * (11 + (q % 3) * 3), -2.5 + q * 0.46, q % 2 ? t.leaf[0] : t.leaf[1], '#00000040');
    } },
  ],
};

// The tiled wall behind the Powers page: base, groove, lit edge, leaf print.
export const WALL = ['#12494a', '#0b3335', '#1a5a58', '#175350'];

// The title screen: sunrise over a jungle lake.
export const TITLE = {
  sky: ['#1c4f86', '#ffb35c', '#ffe3a0'], sun: '#fff4bf', leaf: ['#12704f', '#0b4f3e'],
  paint(g, W, H, u) {
    const sx = W / 2, sy = H * 0.5;
    g.fillStyle = '#fff0b840'; // sunbeams
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8 + 0.1; g.beginPath(); g.moveTo(sx, sy); g.arc(sx, sy, u * 130, a, a + Math.PI / 16); g.fill(); }
    oval(g, sx, sy, u * 25, u * 25, '#ffe9a060'); oval(g, sx, sy, u * 18, u * 18, '#fff4bf');
    for (const [x, y, s] of [[0.14, 0.27, 1], [0.84, 0.21, 1.2], [0.72, 0.36, 0.7], [0.3, 0.4, 0.6]]) for (const [dx, dy, r] of [[-5, 0.6, 3.4], [0, -0.6, 4.6], [5, 0.4, 3.6], [9, 1.2, 2.2], [-9, 1.4, 2]]) oval(g, W * x + dx * u * s, H * y + dy * u * s, r * 1.5 * u * s, r * 0.62 * u * s, '#ffe6c4');
    // far mountains, then three bands of trees
    poly(g, [[-5, H * 0.62], [W * 0.1, H * 0.5], [W * 0.2, H * 0.56], [W * 0.34, H * 0.45], [W * 0.47, H * 0.58], [W * 0.6, H * 0.53], [W * 0.76, H * 0.44], [W * 0.88, H * 0.55], [W + 5, H * 0.5], [W + 5, H * 0.75], [-5, H * 0.75]], '#8a7fb0');
    poly(g, [[W * 0.34, H * 0.45], [W * 0.385, H * 0.496], [W * 0.355, H * 0.49], [W * 0.335, H * 0.502], [W * 0.305, H * 0.473]], '#f3dcd8'); poly(g, [[W * 0.76, H * 0.44], [W * 0.8, H * 0.476], [W * 0.77, H * 0.474], [W * 0.75, H * 0.488], [W * 0.722, H * 0.464]], '#f3dcd8');
    for (const [y, c, r, k0] of [[0.605, '#4f8f8a', 5.2, 3], [0.645, '#2f7a63', 6.4, 20], [0.69, '#1c5f4b', 7.4, 41]]) { for (let x = -r * u, k = k0; x < W + r * u * 2; x += r * u * 1.15, k++) oval(g, x, H * y + rnd(k) * r * u * 0.55, r * u, r * u * (0.8 + rnd(k + 5) * 0.4), c); g.fillStyle = c; g.fillRect(0, H * y + u * 2, W, H); }
    // the lake, with the sun laid across it
    const wy = H * 0.74; g.fillStyle = '#2f86a6'; g.fillRect(0, wy, W, H); g.fillStyle = '#256f91'; g.fillRect(0, H * 0.86, W, H);
    for (let k = 0; k < 15; k++) { const y = wy + u * (0.8 + k * 1.75), w = u * (17 - k * 0.75) * (0.55 + rnd(k) * 0.6); box(g, sx - w + rnd(k + 9) * u * 5, y, w * 1.7, u * 0.62, 0, k < 6 ? '#ffe3a0' : '#7cc3cc'); }
    for (let k = 0; k < 16; k++) box(g, W * rnd(k + 70), wy + (H - wy) * rnd(k + 80), u * (3 + rnd(k) * 4), u * 0.5, 0, '#5fb0c4');
    for (const [x, y, s] of [[0.2, 0.83, 1.1], [0.8, 0.8, 0.8], [0.72, 0.92, 1.3], [0.3, 0.95, 1]]) { oval(g, W * x, H * y, u * 5 * s, u * 1.5 * s, '#1f6b46'); oval(g, W * x, H * y - u * 0.35, u * 4.6 * s, u * 1.2 * s, '#4fa85a'); for (let k = -1; k < 2; k++) oval(g, W * x + k * u * s, H * y - u * 1.5 * s, u * 0.75 * s, u * 1.4 * s, k ? '#ff8fb8' : '#ffd0e2', k * 0.5); }
    // a big tree on each side holds up the leaves
    for (const side of [0, 1]) { const x = (v) => (side ? W - v : v); poly(g, [[x(-2), H * 1.02], [x(u * 9), H * 1.02], [x(u * 5.5), H * 0.82], [x(u * 4.6), H * 0.4], [x(u * 6), H * 0.1], [x(-2), 0]], '#4a3327'); poly(g, [[x(u * 1.2), H], [x(u * 3), H * 0.8], [x(u * 2.4), H * 0.3], [x(u * 1.4), H * 0.3]], '#6b4a35'); g.strokeStyle = '#2f7a4a'; g.lineWidth = u * 0.8; g.beginPath(); g.moveTo(x(u * 4), H * 0.12); g.bezierCurveTo(x(u * 12), H * 0.42, x(u * 16), H * 0.2, x(u * 22), -5); g.stroke(); }
  },
};
