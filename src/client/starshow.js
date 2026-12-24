// The stars at the end of a battle: each one spins in, slams down and throws sparks. Three light up the whole strip.
import { pixelStar } from './icons.js';

export const SHOW = [150, 58]; // art pixels; the canvas is this size and CSS enlarges it
const SPOT = [[41, 38], [75, 34], [109, 38]], FIRST = 0.35, EACH = 0.45, DROP = 0.28;
const COLORS = ['#ffe788', '#ffc93d', '#ff8a2e', '#ffffff'];
export const landed = (t, got) => Math.max(0, Math.min(got, Math.floor((t - FIRST - DROP) / EACH) + 1)); // how many are down by now
export const showTime = (got) => FIRST + DROP + EACH * Math.max(0, got - 1) + 0.35;
let art = null;

// t: seconds since it opened. calm: everything already in place.
export function paintStars(g, got, t, calm) {
  art ||= [pixelStar(false), pixelStar(true)];
  const [W, H] = SHOW, down = calm ? got : landed(t, got), px = Math.round, r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(px(x), px(y), w, h); };
  const since = (k) => t - (FIRST + DROP + k * EACH), hit = down && !calm ? since(down - 1) : 9;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
  if (hit < 0.2) g.translate(px(Math.sin(hit * 90) * 2 * (1 - hit / 0.2)), px(Math.cos(hit * 70) * 2 * (1 - hit / 0.2))); // each landing shakes it
  if (down === 3) for (let k = 0; k < 12; k++) { // rays turning slowly behind a perfect score
    const a = k * Math.PI / 6 + (calm ? 0 : t * 0.5), far = calm ? 70 : Math.min(70, since(2) * 260);
    for (let d = 14; d < far; d += 2) r(75 + Math.cos(a) * d, 34 + Math.sin(a) * d, 2, 2, d % 4 ? '#ffd76a' : '#ffe9a8');
  }
  SPOT.forEach(([x, y], k) => {
    const size = k === 1 ? 33 : 22, put = (img, z) => g.drawImage(img, px(x - z / 2), px(y - z / 2), px(z), px(z));
    put(art[0], size);
    if (k >= got || (!calm && since(k) < -DROP)) return;
    const f = calm ? 1 : Math.min(1, (since(k) + DROP) / DROP), s = since(k);
    if (f < 1) { // falling toward the page, spinning
      g.save(); g.translate(x, y - (1 - f) * 26); g.rotate((1 - f) * Math.PI * 1.5); const z = size * (1 + (1 - f) * 1.4); g.globalAlpha = Math.min(1, f * 2); g.drawImage(art[1], -z / 2, -z / 2, z, z); g.restore(); return;
    }
    const pop = calm || s > 0.25 ? 0 : Math.sin(s / 0.25 * Math.PI) * 6, bob = calm || down < 3 || s < 0.6 ? 0 : Math.sin(t * 5 + k * 1.2) * 1.4;
    g.save(); g.translate(0, px(bob)); put(art[1], size + pop); g.restore();
    if (calm || s > 0.8) return;
    if (s < 0.09) { g.globalAlpha = 0.85; for (const [a, b] of [[0, 1], [1, 0]]) r(x - size * (0.2 + 0.5 * a), y - size * (0.2 + 0.5 * b), px(size * (0.4 + a)), px(size * (0.4 + b)), '#ffffff'); g.globalAlpha = 1; }
    for (let q = 0; q < 14; q++) { const a = q * 0.449 + k, v = 34 + (q * 17) % 30; if ((q * 7) % 10 / 12 + 0.2 > s) r(x + Math.cos(a) * v * s, y + Math.sin(a) * v * s + s * s * 60, q % 3 ? 2 : 3, q % 3 ? 2 : 3, COLORS[q % 4]); }
  });
}
