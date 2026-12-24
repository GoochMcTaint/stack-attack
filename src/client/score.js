// The score bar above each board, and the points on their way to it.
// A match shows its worth in the bar (blue points x red chain). As its blocks pop, a small "+200" counts up where
// the match was and sparks leave for the bar. Then the number itself flies up along the edge between the boards and
// lands with the chain's multiplier. It all stays small, and away from where the player is looking.
import { COLS, POWER_BASE, RISE_UNITS, matchScore, chainMult } from '../core/config.js';
import { PALETTE } from './blocks.js';
import { FONT, textSize } from './render.js';
import { pixelStar } from './icons.js';

export const BAR = 26; // height it adds above the board
const FLIGHT = 30; // ticks from block to bar
const INK = '#1e1728';

export class ScoreBars {
  constructor(view) { this.view = view; this.tally = { n: 0, chain: 0, step: 0 }; this.stars = null; this.reset(); }
  // goals: in Adventure, the points for your second and third star. reset() leaves them off.
  // best: in Blitz, the score to beat, shown where the rival's would be. null in other matches.
  reset(goals = null, best = null) {
    this.best = best; this.beaten = false;
    this.goals = goals; this.got = 1;
    this.sides = [0, 1].map(() => ({ shown: 0, rolled: 0, groups: [], sparks: [], bump: 0, hot: 0, hand: null, step: 0 }));
    this.tally.n = this.tally.chain = 0;
  }

  collect(match) {
    match.boards.forEach((b, i) => {
      const q = this.sides[i], mine = b === match.boards[this.side ?? 0];
      for (const e of b.events) {
        if (e.type === 'clear') {
          q.groups.push({ left: e.size, size: e.size, points: e.score, base: matchScore(e.size), total: e.score, chain: e.chain, x: e.x, y: e.y, born: b.rowsRisen, seen: 0 });
          q.hand = { base: matchScore(e.size), chain: e.chain, mult: chainMult(e.chain), t: 0 }; q.step = 0;
        }
        if (e.type === 'pop' && !e.bomb && e.c < POWER_BASE) {
          const m = q.groups.find((k) => k.left > 0);
          if (!m) continue;
          const last = m.left === 1, part = last ? m.points : Math.floor(m.base / m.size / 10) * 10, lift = b.rowsRisen + b.riseAcc / RISE_UNITS; m.points -= part; m.left--;
          const start = this.view.calm ? FLIGHT : 0;
          // The last block sends the number itself, holding for a moment so it can be read.
          if (last) q.sparks.push({ x: m.x, y: m.y + lift - m.born, text: `+${m.total.toLocaleString('en-US')}`, part, chain: m.chain, t: start - (start ? 0 : 14), bend: 0.5 });
          else q.sparks.push({ x: e.x, y: e.y + b.riseAcc / RISE_UNITS, c: e.c, part, chain: 0, t: start, bend: ((e.x * 7 + e.y * 3) % 5) / 5 });
        }
      }
      if (mine && this.goals) this.starred(b, i);
      if (mine && this.best && !this.beaten && b.stats.score > this.best) { this.beaten = true; this.view.fx[i].push({ kind: 'card', text: 'New best!', wide: true, color: '#2c7a2a', x: 3.5, y: 11, born: b.rowsRisen, t: 0, life: 110 }); this.tally.chain = 5; }
      if (!mine && this.best !== null) { q.sparks = []; q.groups = []; q.hand = null; q.hot = 0; }
      q.groups = q.groups.filter((m) => m.left > 0);
      q.sparks = q.sparks.filter((k) => {
        if (++k.t < FLIGHT) return true;
        q.shown += k.part; q.bump = Math.max(q.bump, k.text ? Math.min(20, 8 + k.chain * 3) : 4); q.step++;
        if (k.chain > 1) q.hot = Math.min(110, 30 + k.chain * 16);
        if (mine) { this.tally.n++; this.tally.step = q.step; if (k.chain > 1) this.tally.chain = k.chain; }
        return false;
      });
      // Big sums roll up over a moment instead of just appearing.
      const gap = q.shown - q.rolled; q.rolled = gap <= 0 || this.view.calm ? q.shown : Math.min(q.shown, q.rolled + Math.max(10, Math.ceil(gap * 0.12 / 10) * 10));
      if (gap > 400) q.bump = Math.max(q.bump, 4 + (this.view.age % 3));
      if (q.bump > 0) q.bump--;
      if (q.hot > 0) q.hot--;
      if (q.hand && ++q.hand.t > 70 && !q.sparks.length && !q.groups.length) q.hand = null;
      // Whatever happens on the way, the number always ends up right.
      if ((!q.sparks.length && !q.groups.length) || match.winner !== null) { q.shown = b.stats.score; if (match.winner !== null) { q.rolled = q.shown; q.sparks = []; q.groups = []; q.hand = null; } }
    });
  }

  // One more star: a card over your board, and the chord a chain gets.
  starred(b, i) {
    const n = 1 + this.goals.filter((g) => b.stats.score >= g).length;
    if (n <= this.got) return;
    this.got = n; this.view.fx[i].push({ kind: 'card', text: `${n} stars`, wide: true, color: '#c98a10', x: 3.5, y: 15, born: b.rowsRisen, t: 0, life: 80 }); this.tally.chain = Math.max(this.tally.chain, n + 1);
  }

  draw(match, info) {
    this.side = info.side;
    const v = this.view, { g, s, dpr } = v, bw = s * COLS;
    const snap = (n) => Math.round(n * dpr) / dpr, rect = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(snap(x), snap(y), snap(w), snap(h)); };
    match.boards.forEach((b, i) => {
      const slot = i ^ info.side, well = v.wells[slot], q = this.sides[i], x = well.x - 9, y = well.y - 62 - BAR + 3, w = bw + 18, h = BAR - 3, small = w < 230, u = small ? 2 : 3;
      // frame with stepped corners
      rect(x + u, y, w - u * 2, h, INK); rect(x, y + u, w, h - u * 2, INK);
      const glow = q.hot > 0 && (v.calm || Math.floor(v.age / 5) % 2 === 0);
      rect(x + u, y + u, w - u * 2, h - u * 2, glow ? '#7a2a12' : '#2f2840'); rect(x + u, y + u, w - u * 2, u * 0.67, glow ? '#ffb52e' : '#4c4366');
      if (q.hot > 0 && !v.calm) for (let k = 0; k * u * 2 < w - u * 2; k++) { // little pixel flames along the top while a chain is hot
        const tall = Math.max(0, Math.round(Math.min(1, q.hot / 40) * (1.4 + Math.sin(k * 2.3 + v.age * 0.35) * 1.3 + Math.sin(k * 0.9 - v.age * 0.23))));
        if (tall) { rect(x + u + k * u * 2, y - tall * u * 0.7, u * 2, tall * u * 0.7 + 1, '#ff6a1f'); if (tall > 1) rect(x + u + k * u * 2, y - (tall - 1) * u * 0.7, u * 2, (tall - 1) * u * 0.7, '#ffd23d'); }
      }
      const mid = y + h / 2 + 0.5, z = small ? 13 : 16;
      // left: what the last match is worth. Points in blue, chain in red.
      const n = q.hand;
      if (n && n.t < 200) {
        const pop = v.calm ? 0 : Math.max(0, 6 - n.t) * 0.5, slam = v.calm || n.t > 16 ? 0 : (n.t % 4 < 2 ? 1 : -1);
        g.font = `${textSize(z, dpr)}px ${FONT}`; const a = g.measureText(n.base).width + (small ? 6 : 12), c = g.measureText('x' + n.mult).width + (small ? 6 : 12);
        rect(x + u * 2, y + u + 1 - pop, a, h - u * 2 - 2, '#2f86e8'); v.label(String(n.base), x + u * 2 + a / 2, mid - pop, z, '#ffffff', 'center', null);
        if (n.chain > 1) { rect(x + u * 2 + a + 2, y + u + 1 + slam, c, h - u * 2 - 2, '#e5473f'); v.label('x' + n.mult, x + u * 2 + a + 2 + c / 2, mid + slam, z, '#ffffff', 'center', null); }
      } else if (this.goals && i === info.side) {
        this.stars ||= [pixelStar(false), pixelStar(true)]; const d = Math.max(1, Math.round((small ? 12 : 16) * dpr / 11)) * 11 / dpr;
        g.imageSmoothingEnabled = false; for (let k = 0; k < 3; k++) g.drawImage(this.stars[+(k < this.got)], snap(x + u * 2 + k * (d + 1)), snap(mid - d / 2 - 1), d, d); g.imageSmoothingEnabled = true;
      } else v.label(this.best !== null && i !== info.side ? 'Your best' : 'Score', x + u * 3, mid, z, '#b9aede', 'left', null);
      if (this.goals && i === info.side) { // how far to the next star
        const [lo, hi] = [[0, this.goals[0]], this.goals][this.got - 1] || [0, 1], f = this.got > 2 ? 1 : Math.max(0, Math.min(1, (q.rolled - lo) / (hi - lo)));
        rect(x + u, y + h - u * 2, w - u * 2, u, '#15101f'); rect(x + u, y + h - u * 2, (w - u * 2) * f, u, this.got > 2 ? '#ffe788' : '#ffc93d');
      }
      // right: the score
      const mark = this.best !== null && i !== info.side, text = mark ? (this.best ? this.best.toLocaleString('en-US') : 'None yet') : q.rolled.toLocaleString('en-US'), grow = v.calm ? 1 : 1 + q.bump * 0.018;
      g.save(); g.translate(x + w - u * 3, mid); g.scale(grow, grow); v.label(text, 0, 0, small ? 15 : 19, q.hot > 0 ? '#ffe14a' : q.bump ? '#fffbe8' : '#ffe788', 'right', small ? null : INK); g.restore();

      // sparks: out to the nearest side, up along the frame, into the number
      const tx = x + w - (small ? 24 : 40), ty = mid;
      const mine = i === info.side, faint = mine ? 1 : 0.65, big = Math.max(small ? 15 : 18, s * 0.75) * (mine ? 1 : 0.85);
      const path = (k, p) => {
        const f = p * p * (3 - 2 * p), x0 = well.x + (k.x + 0.5) * s, y0 = v.middle(i, k.y);
        const side = slot ? well.x - 4 - k.bend * 6 : well.x + bw + 4 + k.bend * 6; // the edge between the boards
        return [(1 - f) ** 2 * x0 + 2 * f * (1 - f) * (side * 2 - (x0 + tx) / 2) + f * f * tx, y0 + (ty - y0) * f * (0.35 + 0.65 * f), f];
      };
      const unit = Math.max(1, Math.round(s * dpr * 0.09)) / dpr;
      for (const k of q.sparks) if (!k.text && !v.calm) for (let e = 3; e >= 0; e--) {
        const p = (k.t - e * 1.5) / FLIGHT; if (p < 0) continue;
        const [X, Y] = path(k, p), size = unit * (e ? 3 - e * 0.5 : 3.5) * (mine ? 1 : 0.75);
        g.globalAlpha = faint * (e ? 0.6 - e * 0.14 : 1);
        if (!e) rect(X - size / 2 - unit / 2, Y - size / 2 - unit / 2, size + unit, size + unit, INK);
        rect(X - size / 2, Y - size / 2, size, size, e ? PALETTE[k.c].base : PALETTE[k.c].light); if (!e) rect(X - size / 4, Y - size / 4, size / 2, size / 2, '#ffffff');
      }
      // The number: counting up while its blocks pop, then on its way.
      for (const m of q.groups) if (m.left < m.size) {
        const y0 = Math.min(well.y + v.rows * s - big, v.middle(i, m.y + b.rowsRisen + b.riseAcc / RISE_UNITS - m.born));
        g.globalAlpha = faint; v.label(`+${Math.floor(m.base * (m.size - m.left) / m.size / 10) * 10}`, Math.max(well.x + big * 1.4, Math.min(well.x + bw - big * 1.4, well.x + (m.x + 0.5) * s)), y0, big, '#fff6dc', 'center', INK);
      }
      if (!v.calm) for (const k of q.sparks) if (k.text) {
        const wait = k.t < 0, [X, Y, f] = path(k, Math.max(0, k.t / FLIGHT)), hit = wait ? 1 + Math.max(0, k.t + 14 < 6 ? (6 - k.t - 14) * 0.07 * Math.min(3, k.chain) : 0) : 1 - f * 0.15;
        const half = big * k.text.length * 0.3;
        g.globalAlpha = faint; v.label(k.text, Math.max(well.x + half, X), Y, big * hit, k.chain > 1 ? '#ffb52e' : '#ffe788', 'center', k.chain > 1 ? '#7a1f12' : INK);
      }
      g.globalAlpha = 1;
    });
  }
}
