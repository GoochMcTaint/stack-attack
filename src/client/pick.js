// Choosing a character: a line-up that spins left and right in front of that character's home, and a little board
// where their ability plays over and over. The words and buttons are in index.html (#pick).
import * as C from '../core/config.js';
import { who } from '../shared/roster.js';
import { ABILITIES } from '../shared/abilities.js';
import { walker, drawCharacter, TALL } from './characters.js';
import { HEAD, SIZE } from './pixels.js';
import { Sprites } from './blocks.js';
import { drawAbilities, deathRoll, onCursor, gooTile } from './abilities.js';
import { drawPlate } from './nameplate.js';

const INK = '#1e1728', ease = (p) => 1 - (1 - Math.max(0, Math.min(1, p))) ** 3;
const SPIN = 380, LOCK = 800; // milliseconds

export class Picker {
  constructor(view, art) { this.view = view; this.art = art; this.dim = new Map(); }
  open(list, id, wear) { this.list = list; this.at = Math.max(0, list.indexOf(id)); this.from = this.at; this.wear = wear; this.was = null; this.turned = -1e9; this.opened = performance.now(); this.locked = 0; this.dir = 1; }
  get id() { return this.list[this.at]; }
  // Where the line-up is now, as a fractional place in the list.
  get place() { const p = (performance.now() - this.turned) / SPIN; return this.from + (this.goal() - this.from) * (this.view.calm ? 1 : ease(p)); }
  goal() { const n = this.list.length; let d = this.at - this.from; d -= Math.round(d / n) * n; if (Math.abs(d) * 2 === n) d = Math.abs(d) * this.dir; return this.from + d; }
  turn(d) { this.to((this.at + d + this.list.length) % this.list.length, d); }
  to(i, d = 1) { if (this.locked || i === this.at) return false; const now = this.place; this.was = this.id; this.dir = d; this.at = i; this.from = now; this.turned = performance.now(); return true; }
  lock() { this.locked = performance.now(); return this.view.calm ? 200 : LOCK; }

  // box: where on the screen the line-up goes.
  draw(box) {
    const v = this.view, { g, W, H, dpr } = v, now = performance.now(), n = this.list.length, since = now - this.turned, look = who(this.id).theme, snap = (q) => Math.round(q * dpr) / dpr;
    // The new home slides in behind a slanted, stepped edge in the character's colors.
    const p = v.calm || !this.was ? 1 : ease(since / SPIN), step = Math.max(10, Math.round(H / 26)), lean = H * 0.35;
    this.art.home(p < 1 ? this.was : this.id);
    if (p < 1) {
      const edge = (y) => { const q = p * (W + lean + step * 5) - (y / H) * lean - step * 4; return this.dir > 0 ? W - q : q; };
      const slant = (back) => { g.beginPath(); g.moveTo(this.dir > 0 ? W : 0, 0); for (let y = 0; y < H; y += step) { const x = edge(y) + back * this.dir; g.lineTo(x, y); g.lineTo(x, y + step); } g.lineTo(this.dir > 0 ? W : 0, H + step); g.closePath(); };
      for (const [back, c] of [[-step * 4, INK], [-step * 3, look.frame[0]], [-step * 1.2, '#fff6dc']]) { slant(back); g.fillStyle = c; g.fill(); }
      g.save(); slant(0); g.clip(); this.art.home(this.id); g.restore();
    }
    const cx = box.x + box.w / 2, floor = box.y + box.h * 0.93, low = Math.min(box.h * 0.8, box.w * 1.15), zoom = Math.max(1, Math.floor(low / (TALL + 6) * dpr)) / dpr;
    // A slanted band in their colors with the name running through it, over and over.
    const mid = box.y + box.h * 0.46, tall = box.h * 0.42, name = who(this.id).name.toUpperCase();
    g.save(); g.beginPath(); g.moveTo(0, mid - tall / 2 + W * 0.04); g.lineTo(W, mid - tall / 2 - W * 0.04); g.lineTo(W, mid + tall / 2 - W * 0.04); g.lineTo(0, mid + tall / 2 + W * 0.04); g.closePath();
    g.fillStyle = INK; g.globalAlpha = 0.72; g.fill(); g.clip(); g.globalAlpha = 0.9; g.translate(0, mid); g.rotate(-0.08 * (W > H ? 1 : 0.9)); 
    const size = tall * 0.62; v.label(name, -9999, 0, size); const wide = g.measureText(name + ' ').width, run = v.calm ? 0 : (now * 0.05) % wide;
    for (let x = -wide - run; x < W * 1.1; x += wide) v.label(name, x, W * 0.02, size, look.frame[1], 'left', null);
    g.restore();
    // The rest of the cast curves away on both sides, in the dark.
    const place = this.place, order = this.list.map((id, i) => { let d = i - place; d -= Math.round(d / n) * n; return [id, d]; }).filter(([, d]) => Math.abs(d) < 2.6).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    const gone = this.locked ? ease((now - this.locked) / 300) : 0, swing = Math.min(box.w * 0.33, zoom * SIZE * 1.1);
    g.fillStyle = INK; for (const [q, h] of [[1, 0], [0.9, 4]]) g.fillRect(snap(cx - zoom * 25 * q), snap(floor - zoom * 1 + h * zoom * 0.5), snap(zoom * 50 * q), zoom * 5);
    g.fillStyle = look.frame[1]; g.fillRect(snap(cx - zoom * 24), snap(floor), snap(zoom * 48), zoom * 3); g.fillStyle = look.frame[0]; g.fillRect(snap(cx - zoom * 24), snap(floor - zoom), snap(zoom * 48), zoom * 2.5);
    for (const [id, d] of order) {
      const a = Math.abs(d), near = Math.max(0, 1 - a), z = a < 0.01 ? zoom : zoom * (0.5 + 0.5 * near) * (a > 1 ? 1 - (a - 1) * 0.22 : 1), x = cx + Math.sign(d) * (a < 1 ? a : 1 + (a - 1) * 0.5) * swing, front = a < 0.5;
      const hop = front && !v.calm ? (this.locked ? Math.abs(Math.sin((now - this.locked) / 130)) * zoom * 6 : since < SPIN + 260 && since > SPIN * 0.7 ? Math.sin((since - SPIN * 0.7) / (SPIN * 0.3 + 260) * Math.PI) * zoom * 7 : Math.floor(now / 460) % 2 * zoom) : 0;
      const mood = !front ? 'normal' : this.locked || (since < 900 && since > 200) ? 'happy' : now % 3400 < 130 ? 'blink' : 'normal';
      const w = SIZE * z, h = (TALL + HEAD) * z, y = floor - (1 - near) * zoom * 9 + z - hop;
      g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = front ? 1 : Math.max(0, Math.min(1, 2.6 - a)) * (1 - gone); g.translate(snap(x), snap(y)); if (this.facing < 0) g.scale(-1, 1);
      const art = walker(id, 0, mood, this.wear); g.drawImage(art, -w / 2, -h, w, h);
      if (a > 0.02) { g.globalAlpha *= Math.min(1, a) * 0.62; g.drawImage(this.shade(id, art), -w / 2, -h, w, h); }
      g.restore();
    }
    if (this.locked && !v.calm) { // chosen: a white flash and a burst of blocks
      const q = (now - this.locked) / LOCK; g.globalAlpha = Math.max(0, 0.8 - q * 4); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      for (let k = 0; k < 22; k++) { const a = k * 0.286, far = zoom * (18 + 52 * ease(q * 1.3)) * (k % 2 ? 1 : 0.75), z = zoom * 4 * (1 - q); g.fillStyle = [look.frame[0], '#fff6dc', '#ffe14a'][k % 3]; g.fillRect(snap(cx + Math.cos(a) * far - z / 2), snap(floor - zoom * 30 + Math.sin(a) * far - z / 2), z, z); }
    }
    // Their name lands with a thump.
    const f = v.calm ? 1 : Math.min(1, Math.max(0, (since - 90) / 170)), big = Math.min(box.w * 0.2, box.h * 0.22);
    if (f > 0) { g.globalAlpha = f; g.save(); g.translate(cx, box.y + big * 0.52); g.rotate(-0.05); g.scale(1 + (1 - f) * 1.1, 1 + (1 - f) * 1.1); drawPlate(g, this.id, 0, big * 0.9, box.w * 0.94, big * 1.75, dpr); g.restore(); g.globalAlpha = 1; }
  }
  shade(id, art) {
    if (!this.dim.has(art)) { if (this.dim.size > 60) this.dim.clear(); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = art.width; c.height = art.height; g.drawImage(art, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#120c1e'; g.fillRect(0, 0, c.width, c.height); this.dim.set(art, c); }
    return this.dim.get(art);
  }

  // ---- the demonstration ----
  // canvas: where to draw. A stand-in for the real board: same tiles, same effects, a made-up match.
  demo(canvas) {
    const id = this.id, name = who(id).ability, dpr = Math.min(3, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight; if (!W) return;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const s = Math.floor(W / 8 * dpr) / dpr, g = canvas.getContext('2d'), rows = Math.ceil(H / s);
    if (this.size !== s * dpr) { this.size = s * dpr; this.tiles = new Sprites(this.size); }
    const calm = this.view.calm, since = performance.now() - Math.max(this.turned, this.opened), last = { nap: C.NAP_TICKS, flap: C.FLAP_TICKS, chameleon: C.SHIFT_TICKS, roll: C.ROLL_TICKS, roar: C.ROAR_TICKS }[name] || 200, all = 100 + last + 40;
    const t = calm ? 100 + Math.round(last * 0.5) : Math.floor(since * 0.06) % all, on = t - 100, left = on >= 0 ? Math.max(0, last - on) : 0; // on: ticks since it landed
    const v = Object.assign(Object.create(this.view), { g, s, age: t, side: 0, rows, dpr, stage: { chars: [id === 'pip' ? 'zuzu' : 'pip', id], wear: [[], []] }, gale: [name === 'flap' ? left : 0, 0], calm });
    const b = { nap: name === 'nap' ? left : 0, roll: name === 'roll' ? left : 0, shift: name === 'chameleon' ? left : 0, roar: name === 'roar' ? left : 0, tricked: false, recall: 0 }, r = { x: 0, y: 0, w: s * 8, h: H };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#0b2b33'; g.fillRect(0, 0, W, H); g.fillStyle = '#10363f'; for (let x = 0; x < 8; x += 2) g.fillRect(x * s, 0, s, H);
    const px = (x) => x * s, py = (y) => H - (y + 1) * s, tall = [2, 3, 2, 3, 3, 2, 3, 2].map((n) => Math.min(rows - 1, n));
    // The selector wanders; how it wanders is the point of some abilities.
    const beat = Math.floor(t / 18), roam = [1, 2, 3, 4, 5, 4, 3, 2]; let cx = roam[beat % 8], cy = 1;
    if (b.nap || b.roar) cx = roam[Math.floor(100 / 18) % 8];
    g.save(); if (b.roar && !calm) g.translate(Math.sin(t * 2.1) * s * 0.06, 0); deathRoll(v, b, r);
    for (let x = 0; x < 8; x++) for (let y = 0; y < tall[x]; y++) {
      let c = (x * 3 + y * 2 + (x > 3 ? 1 : 0)) % 4, w = 1; const goo = name === 'sticky' && on > 0 && (x * 5 + y * 3) % 7 < 3 && !(on > 110 && x === cx && y === cy);
      if (b.shift) { const k = Math.floor(on / C.SHIFT_EVERY); c = (c + k * (x % 3 + 1) + y * k) % 4; if (!calm && on % C.SHIFT_EVERY < 9) w = Math.abs(Math.cos((on % C.SHIFT_EVERY + 1) / 10 * Math.PI)); }
      g.save(); g.translate(px(x) + s / 2, py(y) + s / 2);
      if (v.gale[0] && !calm) { const f = Math.min(1, left / 30); c = (c + Math.floor(t / 7) + x) % 4; g.translate(-f * s * (0.45 + Math.sin(t * 0.33 + y + x * 0.4) * 0.6), Math.sin(t * 0.21 + x * 1.7) * s * 0.3 * f); g.rotate(-f * (0.3 + Math.sin(t * 0.4 + x + y) * 0.35)); }
      g.drawImage(this.tiles.block(c, b.roar > 0), -s / 2 * w, -s / 2, s * w, s); if (goo) gooTile(v, -s / 2, -s / 2, s, s, x * 3 + y); g.restore();
    }
    drawAbilities(v, b, 0, r, false); g.restore();
    g.save(); if (b.roar && !calm) g.translate(Math.sin(t * 2.7) * s * 0.17, Math.cos(t * 3.3) * s * 0.12); deathRoll(v, b, r); v.cursor({ x: cx, y: cy, vertical: false }, px, py); onCursor(v, b, px(cx), py(cy), s * 2, s); g.restore();
    drawAbilities(v, b, 0, r, true);
    // Power-ups in the two abilities that are about them: thrown by the rival and coming back, or thrown three times.
    const icon = (kind, x, y, z, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.imageSmoothingEnabled = true; g.drawImage(this.view.icon(kind), -z / 2, -z / 2, z, z); g.restore(); }, say = (text, q) => { const { color, deep } = ABILITIES[name]; g.save(); g.translate(W / 2, H * 0.42); g.rotate(-0.05); g.fillStyle = INK; g.fillRect(-W, -s * 0.8, W * 2, s * 1.6); g.fillStyle = deep; g.fillRect(-W, -s * 0.8 + 3, W * 2, s * 1.6 - 6); v.label(text, 0, 1, s * 0.8 * q, color); g.restore(); };
    if (name === 'tricky') { const q = on / 90; if (on > 10 && q < 1) { const e = q < 0.5 ? q * 2 : 2 - q * 2; icon(0, s * 2 + e * s * 4.4, H * 0.45 - Math.sin(e * 3.1) * s * 0.6, s * 1.7, calm ? 0 : q * 9); if (q > 0.3 && q < 0.75) drawCharacter(g, id, 'happy', W - s * 0.9, H * 0.72, s * 2.6, { dpr, flip: true }); } if (q >= 1 && t < all - 30) { g.fillStyle = '#8fe4ff88'; g.fillRect(0, 0, W, H); say('Backfired!', 1); } }
    if (name === 'forget' && on > 0) for (let k = 0; k < 3; k++) { const q = (on - k * 50) / 40; if (q > 0 && q < 1) icon([4, 0, 2][0], W - s - q * (W - s * 3), H * 0.4 - Math.sin(q * 3.1) * s * 0.6, s * 1.8, calm ? 0 : q * 7); if (q >= 1 && q < 1.5) say(`${k + 1}!`, 1.2); }
    if (name === 'sticky' && on >= 0 && on < 26) for (let k = 0; k < 24; k++) { const a = k * 1.3, d = s * (0.5 + on * 0.12 * (1 + k % 3)); g.fillStyle = k % 3 ? '#86e02a' : '#efffc8'; g.fillRect(W / 2 + Math.cos(a) * d, H * 0.7 + Math.sin(a) * d * 0.6, s * 0.2, s * 0.2); }
    if (t > 55 && on < 0) { const q = (t - 55) / 45; drawCharacter(g, id, 'happy', W + s - q * (W / 2 + s), H * 0.5 + s * 1.4 - Math.sin(q * 3.1) * s * 0.4, s * 2.6, { dpr, flip: true }); }
  }
}
