// The tutorial: a script played on a real match. No graphics here, so tests can play it through.
import { Match } from '../core/match.js';
import { IDLE, SWAP, HOVER } from '../core/board.js';
import { BTN, COLS, POWERS, ABILITY_COST, POWER_BASE, COUNTDOWN_TICKS } from '../core/config.js';

const MOVE = BTN.LEFT | BTN.RIGHT | BTN.UP | BTN.DOWN;
const power = (n) => POWERS.indexOf(n);

const tile = (ch) => { const c = 'RBYG'.indexOf(ch); return c >= 0 ? c : POWER_BASE + power(ch === 'b' ? 'bomb' : 'freeze'); };

// Boards, top row first. R B Y G are blocks, b a bomb, f a freeze, # a full-width stone.
const PLAIN = ['BYGRBYGR', 'GRBYGRBY', 'YBRGYBRG', 'RGYBRGYB', 'BYGRBYGR', 'GRBYGRBY'];
const UNDER = ['GBRGYBRG', 'BYGBRGBY', 'YGRYBYGR'];

// read:  the game is paused until the player presses Next.
// do:    the game runs; `target` is marked and is the only place a swap counts; `done` ends the step.
// watch: the game runs with no input until `done`.
// rows: what comes up from below, first row first, when the player raises the stack.
// arrive: the selector is thrown onto the board. you: it carries a tag. rival: the coach's selector shows from here on.
// keys names the control to mention: {swap} in the text becomes the player's own key or button.
const settled = (L) => L.since > 4 && !L.me.busy && !L.me.chain && !L.me.grid.flat().some((k) => k?.s === SWAP);
const at = (L) => { const c = L.me.cursor, t = L.step.target; return c.x === t.x && c.y === t.y && c.vertical === !!t.v; };
const swapped = (L) => L.saw('swap') && settled(L);

export const STEPS = [
  { part: 'Welcome', type: 'read', board: PLAIN, say: 'Oh. Hey. I’m {coach}. I’ll teach you to play, nice and slow. Everything stops while I’m talking, so take your time.' },
  { type: 'read', say: 'The left board is yours. The right one is mine. New blocks keep rising from the bottom, and if your stack goes over the top, you lose.' },

  { part: 'Moving', type: 'do', arrive: true, you: true, allow: MOVE, target: { x: 1, y: 4 }, done: at, say: 'Here comes your selector. That flashing box is you! It always holds two tiles.', todo: 'Move it onto the bright tiles with {move}.' },
  { part: 'Swapping', type: 'do', you: true, allow: MOVE | BTN.SWAP, target: { x: 1, y: 4 }, done: swapped, say: 'Perfect. Now make those two tiles trade places.', todo: 'Press {swap} to swap them.' },
  { part: 'Turning', type: 'do', allow: MOVE | BTN.SWAP | BTN.ROTATE, target: { x: 5, y: 2, v: true }, done: swapped, say: 'You can swap up and down too. Turn the selector on its end first.', todo: 'Press {rotate} to turn it, move to the bright tiles, then press {swap}.' },
  { type: 'read', say: 'Lovely. That’s all the moving there is. Now let’s make some of these disappear.' },

  { part: 'Matching', type: 'do', board: ['RRYRBGYB', ...UNDER], allow: MOVE | BTN.SWAP | BTN.ROTATE, target: { x: 2, y: 3 }, done: (L) => L.saw('clear') && L.since > 0 && L.after('clear') > 12, say: 'Line up three or more of the same color, across or down, and they clear. Three gorillas are nearly in a row.', todo: 'Swap the bright tiles.' },
  { type: 'read', say: 'There! Matched tiles flash, make a face, then pop one at a time. Anything above them drops down to fill the gap.' },
  { type: 'watch', done: settled },

  { part: 'Combos', type: 'do', board: ['..R.....', 'RRYRBGYB', ...UNDER], allow: MOVE | BTN.SWAP | BTN.ROTATE, target: { x: 2, y: 3, v: true }, done: (L) => L.saw('clear') && L.after('clear') > 12, say: 'Clearing three is fine. Clearing four or more at once is a combo, and combos hurt your rival.', todo: 'Turn the selector with {rotate}, then swap the bright tiles.' },
  { type: 'read', say: 'Four at once! The number shows how big it was. Now keep an eye on my board.' },
  { type: 'watch', done: (L) => L.rival.pieces.length > 0 && L.rival.pieces.every((p) => p.s === IDLE) && settled(L) },
  { type: 'read', say: 'Ow. Combos drop stone on your rival. The bigger the combo, the bigger the stone.' },

  { part: 'Chains', type: 'do', board: ['GBY.....', 'YYRRBRGB', 'GBGYGYRG'], allow: MOVE | BTN.SWAP | BTN.ROTATE, target: { x: 4, y: 1 }, done: (L) => L.me.grid.flat().some((k) => k?.s === HOVER), say: 'Here’s the clever bit. When tiles fall and make another match by themselves, that’s a chain.', todo: 'Swap the bright tiles and watch the snake up top.' },
  { type: 'read', say: 'Hold it right there. The gorillas are gone, and that snake is about to drop beside two more snakes…' },
  { type: 'watch', done: (L) => L.saw('clear') && L.after('clear') > 12 },
  { type: 'read', say: 'That’s a two chain! Every extra link sends more stone, and your points take off. Long chains are worth a fortune.' },
  { type: 'watch', done: settled },

  { part: 'Shoving', type: 'do', board: ['..R.....', 'RRYRRGYB', 'GBYGYBRG', 'BYGBRGBY', 'YGRYBYGR'], allow: MOVE | BTN.SWAP | BTN.ROTATE, target: { x: 2, y: 3, v: true }, done: (L) => L.saw('clear') && settled(L), say: 'Clear five or more at once and you also shove my whole stack upward. Please don’t. Well, go on.', todo: 'Turn the selector, then swap the bright tiles.' },
  { type: 'watch', done: (L) => L.sawRival('shoved') && !L.rival.pushing && L.since > 60 },
  { type: 'read', say: 'Rude. But effective. A four chain shoves too.' },

  { part: 'Breaking stone', type: 'do', board: ['########', 'RRYRBGYB', ...UNDER], allow: MOVE | BTN.SWAP | BTN.ROTATE, target: { x: 2, y: 3 }, done: (L) => L.saw('break') && L.after('break') > 50, say: 'When stone lands on you, you can’t move it. Make a match that touches it instead.', todo: 'Swap the bright tiles, right under the stone.' },
  { type: 'read', say: 'The stone cracks into regular tiles you can use. Any stone touching it cracks too.' },
  { type: 'watch', done: settled },

  { part: 'Raising', type: 'do', board: ['RRYRBGYB'], rows: ['GbRGYBRG', 'BYGBRGBY', 'YGRYBYGR'], allow: BTN.RAISE, done: (L) => !L.rows.length && settled(L), say: 'Running low on tiles? Bring up more rows yourself. Handy, but it does bring you closer to the top.', todo: 'Press {raise} three times to raise your stack.' },

  { part: 'Power-ups: Bomb', type: 'do', allow: MOVE | BTN.SWAP | BTN.ROTATE, target: { x: 2, y: 3 }, done: (L) => L.me.held === power('bomb') && settled(L), say: 'Look what came up with them! Black and white tiles are power-ups. They don’t match anything. Make a match beside one to grab it.', todo: 'Swap the bright tiles, next to the bomb.' },
  { type: 'read', say: 'Got it. It’s waiting in the slot above your board. You can only hold one at a time.' },
  { type: 'do', allow: BTN.POWER, done: (L) => L.saw('bomb') && L.after('bomb') > 60 && settled(L), say: 'The bomb helps you. It clears a big square from the fullest part of your own board.', todo: 'Press {power} to use it.' },
  { type: 'read', say: 'Boom. Great when your stack is getting tall. Other power-ups go after your rival instead.' },

  { part: 'Power-ups: Freeze', type: 'do', board: ['RRYRBGYB', 'GfRGYBRG', 'BYGBRGBY', 'YGRYBYGR'], allow: MOVE | BTN.SWAP | BTN.ROTATE, target: { x: 2, y: 3 }, done: (L) => L.me.held === power('freeze') && settled(L), say: 'This one is Freeze. Grab it the same way.', todo: 'Swap the bright tiles, next to the snowflake.' },
  { type: 'do', rival: true, allow: BTN.POWER, done: (L) => L.rival.freeze > 0 && L.rival.freeze < 40, say: 'See my selector moving over there? Go on, freeze it.', todo: 'Press {power} to send it at me.' },
  { type: 'read', say: 'B-brrr. I can’t move my selector for a whole second. In a real match, that’s a long time.' },
  { type: 'watch', done: (L) => L.rival.freeze === 0 && L.since > 30 },
  { part: 'Power-ups: Colorblind', type: 'read', say: 'Rivals can use them on you, too. Here, have a Colorblind. All your tiles will go gray, so go by their faces.' },
  { type: 'do', board: ['RRYRBGYB', ...UNDER], enter: (L) => L.me.hitWith(power('colorblind')), allow: MOVE | BTN.SWAP | BTN.ROTATE, target: { x: 2, y: 3 }, done: (L) => L.saw('hit') && L.saw('clear') && L.after('clear') > 12, say: 'Incoming… See the three gorillas? They still match.', todo: 'Swap the bright tiles.' },
  { type: 'read', say: 'Nice, you didn’t even need the colors. It wears off by itself after a few seconds.' },
  { type: 'watch', enter: (L) => { L.me.gray = Math.min(L.me.gray, 45); }, done: (L) => !L.me.gray && settled(L) },

  { part: 'Specials', type: 'read', enter: (L) => { L.me.ability = L.ability; L.me.charge = Math.round(ABILITY_COST[L.ability] * 0.6); }, say: 'One more. Every character has a special. This is {ability}. {about}' },
  { type: 'do', board: ['RRYRBGYB', ...UNDER], enter: (L) => { L.me.charge = ABILITY_COST[L.ability] - 3; }, allow: MOVE | BTN.SWAP | BTN.ROTATE, target: { x: 2, y: 3 }, done: (L) => L.me.ready && L.saw('clear') && L.after('clear') > 40, say: 'See the bar under your board? Every match fills it, and big ones fill it faster. Yours is nearly full.', todo: 'Swap the bright tiles to fill it.' },
  { type: 'do', allow: BTN.SPECIAL, done: (L) => L.saw('ability') && L.after('ability') > 180, say: 'It’s full! When your board blazes like that, your special is ready. It waits until you use it.', todo: 'Press {special} to let it loose on me.' },
  { type: 'read', say: 'I felt that one. The bar takes a while to fill again, so pick your moment.' },

  { part: 'You’re ready', type: 'read', say: 'That’s everything. Build combos, set up chains, and keep your stack low. The Powers page explains the other power-ups. I’m going back to sleep.', last: true },
];
export const PARTS = STEPS.filter((s) => s.part).map((s) => s.part);

export class Lesson {
  // ability: the special to teach.
  constructor(ability = 'nap') {
    this.ability = ability;
    this.match = new Match(11, { level: 0 });
    this.match.tick = COUNTDOWN_TICKS + 60; // no countdown
    [this.me, this.rival] = this.match.boards;
    for (const b of this.match.boards) { b.training = true; b.lowRows = 0; b.powerIn = 1e9; b.nextRow = b.nextRow.map((c) => (c >= POWER_BASE ? 0 : c)); }
    this.fill(this.rival, PLAIN);
    this.rows = []; this.held = 0; this.index = -1; this.part = 0; this.over = false;
    this.next();
  }
  get step() { return STEPS[this.index]; }
  get paused() { return this.over || this.step.type === 'read'; }

  fill(b, rows) {
    for (const r of b.grid) r.fill(null);
    b.pieces = []; b.riseAcc = 0; b.raising = false; b.topTimer = 0; b.stop = 0; b.chain = 0; b.points = 0; b.push = 0; b.incoming = []; b.shoves = []; b.pushing = 0;
    [...rows].reverse().forEach((r, y) => {
      if (r[0] === '#') { const p = { g: b.nextId++, x: 0, y, w: COLS, h: 1, s: IDLE, t: 0 }; b.pieces.push(p); b.grid[y].fill(p, 0, COLS); return; }
      [...r].forEach((ch, x) => { if (ch === '.') return; b.grid[y][x] = b.block(tile(ch)); });
    });
  }

  // Move on to the next step. Returns false after the last.
  next() {
    if (this.index + 1 >= STEPS.length) { this.over = true; return false; }
    const s = STEPS[++this.index];
    if (s.part) this.part = PARTS.indexOf(s.part) + 1;
    if (s.board) { this.fill(this.me, s.board); this.me.held = null; }
    this.rows = [...(s.rows || [])]; this.below();
    s.enter?.(this);
    this.since = 0; this.mine = new Map(); this.theirs = new Map();
    return true;
  }
  below() { if (this.rows.length) this.me.nextRow = [...this.rows[0]].map(tile); }

  saw(type) { return this.mine.has(type); }
  sawRival(type) { return this.theirs.has(type); }
  after(type) { return this.since - this.mine.get(type); }

  // Run one tick. bits: the player's buttons; anything this step does not teach is ignored.
  tick(bits) {
    if (this.paused) return;
    const s = this.step, was = this.held; this.held = bits; // what is really held down, not what was let through: a refused press is refused once
    bits &= s.allow || 0; if (s.rows && !this.rows.length) bits = 0;
    // A swap only counts on the bright tiles, so the lesson cannot be broken.
    const pressing = bits & BTN.SWAP & ~was;
    this.nudge = false; if (!(bits & BTN.SWAP)) this.refused = false;
    if (this.refused) bits &= ~BTN.SWAP;
    if (pressing && s.target && !(at(this) && !this.saw('swap'))) { bits &= ~BTN.SWAP; this.refused = true; this.nudge = !this.saw('swap'); }
    else if (pressing) bits = BTN.SWAP; // nothing may move the selector in the same instant
    // The coach fidgets with his selector so you can see it freeze.
    const f = this.match.tick % 44, rival = f === 0 ? BTN.LEFT : f === 22 ? BTN.RIGHT : 0;
    this.match.step(bits, rival);
    this.since++;
    for (const [b, log] of [[this.me, this.mine], [this.rival, this.theirs]]) for (const e of b.events) log.set(e.type, this.since);
    if (this.rows.length && this.me.events.some((e) => e.type === 'raise')) { this.rows.shift(); this.below(); if (!this.rows.length) this.me.raising = false; }
    if (s.done(this)) this.next();
  }
}
