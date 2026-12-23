// A tiny pixel-art canvas: a grid of flat colors, no smoothing. Shapes are built as parts;
// each part gets one shade, one highlight (light from the top left) and a dark outline.
export const SIZE = 40;
export const HEAD = 12; // extra rows above a character, for tall hats. Row 0 stays the top of the art; hats go negative.
export const INK = '#1e1728';

export class Pixels {
  // Taller than wide when there are legs to fit in. top: rows of headroom.
  constructor(height = SIZE, top = 0) { this.h = height; this.top = top; this.p = new Array(SIZE * (height + top)).fill(null); }
  clothe() { this.dress?.(this); } // art calls this once the body is done and before the head
  get(x, y) { return x >= 0 && y >= -this.top && x < SIZE && y < this.h ? this.p[(y + this.top) * SIZE + x] : null; }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= -this.top && x < SIZE && y < this.h) this.p[(y + this.top) * SIZE + x] = c; }

  // cells: a Set of y * 64 + x (coordinates may run off the edge). tones: [base, shade, light].
  part(cells, tones, { outline = INK, shade = true } = {}) {
    const [base, dark, lite] = tones, has = (x, y) => cells.has((y + 64) * 256 + x + 64);
    for (const id of cells) {
      const x = id % 256 - 64, y = Math.floor(id / 256) - 64;
      let c = base;
      if (shade && dark && (!has(x + 2, y + 1) || !has(x + 1, y + 2))) c = dark;
      else if (shade && lite && !has(x - 2, y - 1) && has(x + 1, y)) c = lite;
      this.set(x, y, c);
    }
    if (outline) for (const id of cells) {
      const x = id % 256 - 64, y = Math.floor(id / 256) - 64;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!has(x + a, y + b)) this.set(x + a, y + b, outline);
    }
    return this;
  }
  // Recolor only where a part already is: spots, bellies, stripes.
  paint(cells, color, on) {
    for (const id of cells) { const x = id % 256 - 64, y = Math.floor(id / 256) - 64, c = this.get(x, y); if (c && c !== INK && (!on || on.includes(c))) this.set(x, y, color); }
    return this;
  }
  // Rows of letters. '.' is skipped; key maps letters to colors.
  stamp(x, y, rows, key, flip = false) {
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') this.set(x + (flip ? r.length - 1 - i : i), y + j, key[ch] || INK); }));
    return this;
  }
}

// ---- shapes: each returns a set of cells ----
const id = (x, y) => (y + 64) * 256 + x + 64;
// The whole sprite, headroom included, as a canvas.
export function toCanvas(p) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = SIZE; c.height = p.h + p.top;
  p.p.forEach((color, i) => { if (color) { g.fillStyle = color; g.fillRect(i % SIZE, Math.floor(i / SIZE), 1, 1); } });
  return c;
}
export const oval = (cx, cy, rx, ry) => {
  const s = new Set();
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
    if (((x - cx) / (rx + 0.25)) ** 2 + ((y - cy) / (ry + 0.25)) ** 2 <= 1) s.add(id(x, y));
  return s;
};
export const rect = (x, y, w, h) => { const s = new Set(); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) s.add(id(x + i, y + j)); return s; };
export const poly = (...pts) => {
  const s = new Set(), ys = pts.map((p) => p[1]);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
    const xs = [];
    pts.forEach(([x1, y1], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) xs.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1)); });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) s.add(id(x, y));
  }
  return s;
};
// A round brush dragged along points.
export const tube = (r, ...pts) => {
  let s = new Set();
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2) || 1;
    for (let k = 0; k <= n; k++) s = join(s, oval(x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n, r, r));
  }
  return s;
};
export const join = (...sets) => new Set(sets.flatMap((s) => [...s]));
export const cut = (a, b) => new Set([...a].filter((c) => !b.has(c)));
export const both = (a, b) => new Set([...a].filter((c) => b.has(c)));
export const flip = (s) => new Set([...s].map((c) => { const x = c % 256 - 64, y = Math.floor(c / 256) - 64; return id(SIZE - 1 - x, y); }));
export const pair = (s) => join(s, flip(s));
