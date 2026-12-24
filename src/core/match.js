import { Board } from './board.js';
import { POWERS, COUNTDOWN_TICKS, PETRIFY_MAX, PETRIFY_GAP, TICKS_PER_SECOND, BLITZ_STEP, BLITZ_LEVELS } from './config.js';

// A two-player match. Same seed + same inputs = same result everywhere, which is what
// makes headless runs, replays, lockstep multiplayer and server verification work.
export class Match {
  constructor(seed, { level = 1, boost = 0, mods = null, petrify = false, blitz = null, abilities = null } = {}) {
    this.seed = seed | 0;
    this.tick = 0;
    this.boards = [new Board(this.seed, level), new Board(this.seed, level)]; // same blocks for both: fair
    this.boards[1].boost = boost;
    if (petrify) { this.boards[1].petrify = PETRIFY_MAX; this.boards[1].petrifyAt = COUNTDOWN_TICKS + PETRIFY_GAP; }
    if (mods) this.boards[0].setMods(mods); // Adventure perks, for the player only
    if (abilities) this.boards.forEach((b, i) => { b.ability = abilities[i] || null; }); // one for each side, see ABILITY_* in config.js
    this.blitz = blitz; // { seconds, lives }: a timed round, or 0 seconds and play until your lives run out
    if (blitz) { this.boards[0].lives = blitz.lives || Infinity; this.boards[1].lives = Infinity; }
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
    if (a.cast) b.strikeWith(a.cast);
    if (b.cast) a.strikeWith(b.cast);
    if (a.fooled !== null) backfire(a, b, a.fooled);
    if (b.fooled !== null) backfire(b, a, b.fooled);
    if (this.blitz) {
      if (a.dead || (this.blitz.seconds && this.left === 0)) { this.winner = 0; return; } // over. Nobody is compared with anybody
      if (this.clock % BLITZ_STEP === 0) for (const k of this.boards) { k.baseLevel += BLITZ_LEVELS; k.events.push({ type: 'faster' }); }
    }
    if (a.dead || b.dead) this.winner = a.dead && b.dead ? 'draw' : a.dead ? 1 : 0;
  }

  get left() { return Math.max(0, this.blitz.seconds * TICKS_PER_SECOND - this.clock); } // ticks to go in a timed round
  get clock() { return Math.max(0, this.tick - COUNTDOWN_TICKS); } // play time

  hash() {
    return (this.boards[1].hash(this.boards[0].hash(2166136261 ^ this.tick)) >>> 0);
  }
}

// Zuzu tricked `from` into using a power-up for `to`: attacks turn around, and help goes to the other side.
function backfire(from, to, kind) {
  if (POWERS[kind] === 'bomb') to.bomb(); else if (POWERS[kind] === 'pinball') to.dropBall(); else from.hitWith(kind);
}
