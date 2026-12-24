import { Board } from './board.js';
import { COUNTDOWN_TICKS, PETRIFY_MAX, PETRIFY_GAP } from './config.js';

// A two-player match. Same seed + same inputs = same result everywhere, which is what
// makes headless runs, replays, lockstep multiplayer and server verification work.
export class Match {
  constructor(seed, { level = 1, boost = 0, mods = null, petrify = false } = {}) {
    this.seed = seed | 0;
    this.tick = 0;
    this.boards = [new Board(this.seed, level), new Board(this.seed, level)]; // same blocks for both: fair
    this.boards[1].boost = boost;
    if (petrify) { this.boards[1].petrify = PETRIFY_MAX; this.boards[1].petrifyAt = COUNTDOWN_TICKS + PETRIFY_GAP; }
    if (mods) this.boards[0].setMods(mods); // Adventure perks, for the player only
    this.winner = null; // null while playing, then 0, 1 or 'draw'
  }

  step(bits0, bits1) {
    if (this.winner !== null) return;
    this.tick++;
    const [a, b] = this.boards;
    if (this.tick <= COUNTDOWN_TICKS) { a.stepFrozen(bits0); b.stepFrozen(bits1); return; }
    a.frozen = b.frozen = false;
    const fromA = a.step(bits0), fromB = b.step(bits1);
    if (fromA) b.receive(fromA.w, fromA.h);
    if (fromB) a.receive(fromB.w, fromB.h);
    if (a.pushOut) b.shove(a.pushOut);
    if (b.pushOut) a.shove(b.pushOut);
    if (a.launch !== null) b.hitWith(a.launch);
    if (b.launch !== null) a.hitWith(b.launch);
    if (a.dead || b.dead) this.winner = a.dead && b.dead ? 'draw' : a.dead ? 1 : 0;
  }

  get clock() { return Math.max(0, this.tick - COUNTDOWN_TICKS); } // play time

  hash() {
    return (this.boards[1].hash(this.boards[0].hash(2166136261 ^ this.tick)) >>> 0);
  }
}
