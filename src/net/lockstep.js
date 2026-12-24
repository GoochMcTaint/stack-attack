import { Match } from '../core/match.js';
import { abilitiesOf } from '../shared/abilities.js';

export const INPUT_DELAY = 4; // ticks between pressing and acting, hides about 67 ms of latency
export const HASH_EVERY = 60;

// Deterministic lockstep: only inputs cross the network. Both sides (and the server)
// run the same Match and advance a tick once both players' inputs for it are known.
export class LockstepSession {
  constructor({ seed, side, send, delay = INPUT_DELAY, chars = [] }) {
    this.match = new Match(seed, { abilities: abilitiesOf(chars) });
    this.side = side;
    this.send = send;
    this.delay = delay;
    this.inputs = [Array(delay).fill(0), Array(delay).fill(0)]; // index = tick - 1
  }

  // Call 60 times a second with the local buttons. Returns the number of ticks simulated.
  step(bits) {
    const mine = this.inputs[this.side], m = this.match;
    if (m.winner !== null) return 0;
    if (mine.length <= m.tick + this.delay) {
      mine.push(bits);
      this.send({ t: 'in', f: mine.length, b: bits });
    }
    let ran = 0;
    // A second step per call lets a client that fell behind catch up.
    while (ran < 2 && m.winner === null && m.tick < Math.min(this.inputs[0].length, this.inputs[1].length)) {
      m.step(this.inputs[0][m.tick], this.inputs[1][m.tick]);
      ran++;
      if (m.tick % HASH_EVERY === 0) this.send({ t: 'hash', f: m.tick, h: m.hash() });
    }
    return ran;
  }

  remoteInput(f, b) {
    const theirs = this.inputs[1 - this.side];
    if (f === theirs.length + 1) theirs.push(b);
  }
}
