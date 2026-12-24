import { Match } from '../src/core/match.js';
import { abilitiesOf } from '../src/shared/abilities.js';
import { BTN_MASK } from '../src/core/config.js';
import { INPUT_DELAY, HASH_EVERY } from '../src/net/lockstep.js';

const MAX_LEAD = 600; // ticks one player may run ahead of the other
export const STALL_MS = 10000;

// Relays inputs between two players and plays the match itself, headless, so the
// server decides the winner. A client cannot claim a win.
export class Room {
  constructor(seed, sendTo, onEnd, now, chars = []) {
    this.match = new Match(seed, { abilities: abilitiesOf(chars) });
    this.sendTo = sendTo;
    this.onEnd = onEnd;
    this.inputs = [Array(INPUT_DELAY).fill(0), Array(INPUT_DELAY).fill(0)];
    this.hashes = new Map();
    this.lastSeen = [now, now];
    this.over = false;
  }

  input(side, f, b, now) {
    const q = this.inputs[side];
    if (this.over || f !== q.length + 1 || !Number.isInteger(b) || b < 0 || b > BTN_MASK) return;
    if (q.length - this.match.tick > MAX_LEAD) return this.end(1 - side, 'flood');
    q.push(b);
    this.lastSeen[side] = now;
    this.sendTo(1 - side, { t: 'in', f, b });
    const m = this.match;
    while (m.winner === null && m.tick < Math.min(this.inputs[0].length, this.inputs[1].length)) {
      m.step(this.inputs[0][m.tick], this.inputs[1][m.tick]);
      if (m.tick % HASH_EVERY === 0) { this.hashes.set(m.tick, m.hash()); this.hashes.delete(m.tick - 20 * HASH_EVERY); }
    }
    if (m.winner !== null) this.end(m.winner, 'topout');
  }

  // A client whose simulation differs is out of sync; the match is voided, not rated.
  hash(side, f, h) {
    if (!this.over && this.hashes.has(f) && this.hashes.get(f) !== h) this.end('void', 'desync');
  }

  leave(side) { this.end(1 - side, 'left'); }

  checkStall(now) {
    const [a, b] = this.lastSeen;
    if (this.over || Math.max(now - a, now - b) < STALL_MS) return;
    if (now - a >= STALL_MS && now - b >= STALL_MS) return this.end('void', 'stalled');
    this.end(a < b ? 1 : 0, 'stalled');
  }

  end(winner, reason) {
    if (this.over) return;
    this.over = true;
    this.onEnd(winner, reason);
  }
}
