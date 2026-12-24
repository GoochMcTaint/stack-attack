// Something was earned: a mystery tile drops in, shakes, and bursts to show it. One at a time, and it stays until a key,
// button or click clears it. The words are in index.html (#reveal); the picture is drawn here in chunky pixels.
import { box } from './sprites.js';

const W = 240, H = 132, CX = 120, CY = 74, INK = '#1e1728', DROP = 0.22, BURST = 0.95;
const COLORS = ['#ffe14a', '#ff7a4a', '#7ddb55', '#5cc0ff', '#ff9ae8', '#ffffff'];
const rnd = (n) => { const v = Math.sin(n * 91.7 + 13.1) * 43758.5; return v - Math.floor(v); };

export class Reveal {
  // el: finds an element by id. onClose: called when the last one is cleared.
  constructor(el, audio, calm, onClose) { this.el = el; this.audio = audio; this.calm = calm; this.onClose = onClose; this.queue = []; this.now = null; this.g = el('revealArt').getContext('2d'); el('reveal').addEventListener('click', () => this.press()); }
  get open() { return !!this.now; }
  // pages: { heading, name, kind, how, count, arts: [canvas] }
  add(pages) { this.queue.push(...pages); }
  next() {
    this.now = this.queue.shift() || null; this.el('reveal').hidden = !this.now; if (!this.now) return this.onClose();
    this.at = performance.now(); this.step = 0; const p = this.now;
    for (const [id, text] of [['revealHead', p.heading], ['revealName', p.name], ['revealKind', p.kind || ''], ['revealHow', p.how || ''], ['revealCount', p.count || '']]) this.el(id).textContent = text;
    this.el('reveal').classList.remove('shown'); if (this.calm) this.burst();
  }
  burst() { this.at = performance.now() - BURST * 1000; this.step = 9; this.el('reveal').classList.add('shown'); this.audio.play('unlock'); }
  // During the build-up a press skips to the prize. After that it clears it.
  press() { if (!this.now) return; if (this.step < 9) return this.burst(); if (performance.now() - this.at < BURST * 1000 + 180) return; this.audio.play('click'); this.next(); }

  frame() {
    if (!this.now) return;
    const g = this.g, t = (performance.now() - this.at) / 1000, r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    if (t >= DROP && this.step < 1) { this.step = 1; this.audio.play('thud', { size: 5 }); }
    if (t > 0.4 && t < BURST && this.step < 1 + Math.floor((t - 0.4) / 0.13) + 1) { this.step++; this.audio.play('reveal', { i: this.step * 3 }); }
    if (t >= BURST && this.step < 9) this.burst();
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
    if (t < BURST) { // the mystery tile
      const p = Math.min(1, t / DROP), y = CY - (1 - p * p) * 130, fear = Math.max(0, (t - 0.35) / (BURST - 0.35)), sx = Math.sin(t * 75) * 5 * fear, squash = t > DROP && t < DROP + 0.12 ? 4 : 0, z = 40 + Math.round(fear * 10);
      if (p === 1) r(CX - 26, CY + 23, 52, 4, '#00000060');
      g.save(); g.translate(Math.round(CX + sx), Math.round(y)); g.rotate(Math.round(Math.sin(t * 52) * fear * 2) * 0.06);
      box(g, -z / 2 - 2 - squash, -z / 2 - 2 + squash, z + 4 + squash * 2, z + 4 - squash, 0, INK); r(-z / 2 - squash, -z / 2 + squash, z + squash * 2, z - squash, fear > 0.6 && Math.floor(t * 24) % 2 ? '#fff6c8' : '#ffc93d'); r(-z / 2 - squash, z / 2 - 6, z + squash * 2, 6, '#c98a10'); r(-z / 2 - squash, -z / 2 + squash, z + squash * 2, 3, '#ffe99a');
      ['.####.', '##..##', '....##', '...##.', '..##..', '......', '..##..'].forEach((q, j) => [...q].forEach((k, i) => { if (k === '#') r(-9 + i * 3, -11 + j * 3 + squash, 3, 3, INK); }));
      if (fear > 0.25) for (const [i, c] of [[-1, 0.25], [1, 0.45], [-0.3, 0.65], [0.5, 0.8]]) if (fear > c) for (let n = 0; n < 7; n++) r(i * z * 0.36 + (rnd(n + c * 9) - 0.5) * 7, -z / 2 + n * 4, 2, 4, '#ffffff'); // light through the cracks
      g.restore(); return;
    }
    const s = t - BURST, spin = this.calm ? 0 : s * 0.35, far = this.calm ? 110 : Math.min(110, 20 + s * 420);
    for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8 + spin; for (let d = 16; d < far; d += 3) { const w = 2 + Math.floor(d / 16), x = CX + Math.cos(a) * d, y = CY + Math.sin(a) * d; g.globalAlpha = 0.55 * (1 - d / 118); r(x - w / 2, y - w / 2, w, w, k % 2 ? '#ffd76a' : '#fff0b8'); } }
    g.globalAlpha = 1;
    if (!this.calm && s < 0.45) for (let n = 0; n < 2; n++) { const q = s / 0.45, d = 14 + q * (90 + n * 26); g.globalAlpha = 1 - q; for (let k = 0; k < 44; k++) { const a = k * Math.PI / 22; r(CX + Math.cos(a) * d - 2, CY + Math.sin(a) * d * 0.9 - 2, 4, 4, n ? '#ffe14a' : '#ffffff'); } g.globalAlpha = 1; }
    // The prize, or up to ten in rows.
    const list = this.now.arts, n = list.length, across = n > 1 ? Math.min(5, Math.ceil(n / (n > 5 ? 2 : 1))) : 1, rows = Math.ceil(n / across), p = Math.min(1, s / 0.3) - 1, grow = this.calm ? 1 : p * p * (3.2 * p + 2.2) + 1, bob = this.calm || s < 0.6 ? 0 : Math.round(Math.sin(s * 2.6) * 2);
    list.forEach((img, i) => {
      const z = (n > 1 ? 1 : 2) * img.width / 40 * 40 / img.width, w = img.width * z * grow, h = img.height * z * grow, x = CX + (i % across - (across - 1) / 2) * 42 - (Math.floor(i / across) === rows - 1 && n % across ? ((n % across) - across) * 21 : 0), y = CY + bob + (Math.floor(i / across) - (rows - 1) / 2) * 44;
      if (w < 2) return; const m = n > 1 ? 1 : 3;
      r(x - w / 2 - m - 2, y - h / 2 - m - 2, Math.round(w + m * 2 + 4), Math.round(h + m * 2 + 4), INK); r(x - w / 2 - m, y - h / 2 - m, Math.round(w + m * 2), Math.round(h + m * 2), '#ffc93d'); r(x - w / 2, y - h / 2, Math.round(w), Math.round(h), '#fff6dc'); g.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h));
      const gl = (s * 90 - 30) % 260; if (!this.calm && gl > 0 && gl < h) { g.save(); g.beginPath(); g.rect(x - w / 2, y - h / 2, w, h); g.clip(); g.globalAlpha = 0.5; for (let q = 0; q < h; q += 2) r(x - w / 2 + gl * 1.6 - q * 0.6, y - h / 2 + q, 7, 2, '#ffffff'); g.restore(); }
    });
    if (this.calm) return;
    for (let k = 0; k < 18; k++) { const a = k * 0.35 + rnd(k), v = 90 + rnd(k + 9) * 130; if (s < 0.9) r(CX + Math.cos(a) * v * s - 3, CY + Math.sin(a) * v * s + s * s * 190 - 3, 7 - Math.floor(s * 5), 7 - Math.floor(s * 5), k % 3 ? '#ffc93d' : '#c98a10'); } // the tile in pieces
    for (let k = 0; k < 46; k++) { const life = s - rnd(k) * 0.25, x = CX + (rnd(k + 3) - 0.5) * 230 * Math.min(1, life * 2.4), y = CY - 40 - rnd(k + 7) * 50 * Math.min(1, life * 4) + life * life * 34 + life * 12; if (life > 0 && y < H) r(x + Math.sin(life * 5 + k) * 3, y, Math.abs(Math.sin(life * 7 + k)) * 3 + 1, 3, COLORS[k % 6]); }
  }
}
