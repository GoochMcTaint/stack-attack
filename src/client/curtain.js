// Changing scenes: the game's own blocks drop in and fill the screen, the new scene is set behind them, and they fall away.
import { drawBlock } from './blocks.js';
import { rnd } from './stage.js';

const IN = 430, HOLD = 90, OUT = 430; // milliseconds
export class Curtain {
  constructor(canvas, audio, calm) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.audio = audio; this.calm = calm; this.tiles = [0, 1, 2, 3].map((c) => [drawBlock(c, 'scared'), drawBlock(c, 'happy')]); this.at = null; canvas.hidden = true; }
  get busy() { return this.at !== null; }
  // change() sets the new scene, once nothing of the old one can be seen.
  play(change) {
    if (this.calm) return change();
    if (this.busy) return;
    this.at = performance.now(); this.change = change; this.canvas.hidden = false; this.audio.curtain(IN / 1000, (IN + HOLD) / 1000);
    const dpr = Math.min(2, devicePixelRatio || 1); this.canvas.width = innerWidth * dpr; this.canvas.height = innerHeight * dpr;
    const cols = 16, z = this.canvas.width / cols; this.z = z; this.cols = cols; this.rows = Math.ceil(this.canvas.height / z);
  }
  frame(now) {
    if (!this.busy) return;
    const t = now - this.at, { g, z, cols, rows } = this, H = this.canvas.height;
    if (this.change && t >= IN + HOLD / 2) { const f = this.change; this.change = null; f(); }
    if (t > IN + HOLD + OUT) { this.at = null; this.canvas.hidden = true; return; }
    g.clearRect(0, 0, this.canvas.width, H); g.imageSmoothingEnabled = false;
    for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
      const late = (rnd(x) * 0.18 + (rows - y) / rows * 0.22) , a = Math.max(0, Math.min(1, (t / IN - late) / 0.55)), b = Math.max(0, Math.min(1, ((t - IN - HOLD) / OUT - late) / 0.58));
      if (!a || b === 1) continue;
      const hit = t / IN - late - 0.55, squash = hit > 0 && hit < 0.12 ? 0.16 * Math.sin(hit / 0.12 * Math.PI) : 0, at = y * z - (1 - a ** 1.7) * (H + z) + b ** 2.2 * (H + z * 2);
      g.drawImage(this.tiles[(x * 3 + y * 5 + (x * y) % 3) % 4][a < 1 ? 0 : 1], Math.floor(x * z), Math.floor(at + z * squash), Math.ceil(z), Math.ceil(z * (1 - squash)));
    }
  }
}
