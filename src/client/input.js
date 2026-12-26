import { BTN } from '../core/config.js';

export const ACTIONS = [
  ['LEFT', 'Move left'], ['RIGHT', 'Move right'], ['UP', 'Move up'], ['DOWN', 'Move down'],
  ['SWAP', 'Swap blocks'], ['ROTATE', 'Rotate selector'], ['RAISE', 'Raise stack'], ['POWER', 'Use power-up'], ['SPECIAL', 'Use special'], ['PAUSE', 'Pause'],
];
// Two keys per action. Values are physical keys, so layouts like AZERTY keep their positions.
export const DEFAULT_KEYS = {
  LEFT: ['ArrowLeft', 'KeyA'], RIGHT: ['ArrowRight', 'KeyD'], UP: ['ArrowUp', 'KeyW'], DOWN: ['ArrowDown', 'KeyS'],
  SWAP: ['KeyZ', 'KeyJ'], ROTATE: ['KeyX', 'KeyK'], RAISE: ['ShiftLeft', 'KeyL'], POWER: ['Space', 'KeyE'], SPECIAL: ['KeyQ', 'KeyC'], PAUSE: ['Escape', 'KeyP'],
};
const NAMES = { ArrowLeft: 'Left', ArrowRight: 'Right', ArrowUp: 'Up', ArrowDown: 'Down', Escape: 'Esc', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt',
  Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`' };
export const keyName = (code) => (!code ? 'None' : NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '));

// Keys saved before power-ups existed: Space moves from swapping to power-ups. Before specials had a button: they get a free key.
export function upgradeKeys(k) {
  if (!k) return k;
  const used = () => Object.values(k).flat();
  if (!k.POWER) {
    for (const list of Object.values(k)) list.forEach((c, i) => { if (c === 'Space') list[i] = used().includes('KeyJ') ? null : 'KeyJ'; });
    k = { ...k, POWER: ['Space', used().includes('KeyE') ? null : 'KeyE'] };
  }
  if (!k.SPECIAL) { const free = ['KeyQ', 'KeyC', 'KeyF', 'KeyV', 'KeyR', 'KeyT', 'KeyG', 'KeyB', 'KeyN', 'KeyM', 'KeyH', 'KeyU', 'KeyI', 'KeyO', 'KeyY'].filter((c) => !used().includes(c)); k = { ...k, SPECIAL: [free[0] ?? null, free[1] ?? null] }; }
  return k;
}
export function upgradePad(p) {
  if (!p || p.SPECIAL !== undefined) return p;
  return { ...p, SPECIAL: [3, 5, 4, 6, 1, 2, 0].find((n) => !Object.values(p).includes(n)) ?? null };
}

// Two people on one keyboard: each gets a half. Someone sharing the screen with a controller keeps the whole keyboard.
export const HALVES = {
  left: { LEFT: ['KeyA'], RIGHT: ['KeyD'], UP: ['KeyW'], DOWN: ['KeyS'], SWAP: ['KeyF'], ROTATE: ['KeyG'], RAISE: ['KeyH'], POWER: ['KeyR'], SPECIAL: ['KeyT'] },
  right: { LEFT: ['ArrowLeft'], RIGHT: ['ArrowRight'], UP: ['ArrowUp'], DOWN: ['ArrowDown'], SWAP: ['Comma'], ROTATE: ['Period'], RAISE: ['Slash'], POWER: ['KeyL'], SPECIAL: ['Semicolon'] },
};
const toMap = (keys) => new Map(Object.entries(keys).flatMap(([a, codes]) => (BTN[a] ? codes.filter(Boolean).map((c) => [c, BTN[a]]) : [])));

// Controllers. Numbers are positions in the browsers' standard layout, so the same button sits under the same
// thumb on every brand: 0 is the bottom face button (A on Xbox, Cross on PlayStation). The left stick always moves.
export const DEFAULT_PAD = { LEFT: 14, RIGHT: 15, UP: 12, DOWN: 13, SWAP: 0, ROTATE: 2, RAISE: 7, POWER: 1, SPECIAL: 3, PAUSE: 9 };
const REST = ['D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
const PAD_NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L stick', 'R stick', ...REST, 'Xbox'],
  playstation: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', ...REST, 'PS', 'Touchpad'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '-', '+', 'L stick', 'R stick', ...REST, 'Home'],
};
export const padFamily = (id = '') => (/054c|playstation|dual ?shock|dual ?sense|^wireless controller/i.test(id) ? 'playstation' : /057e|nintendo|joy-?con|switch/i.test(id) ? 'nintendo' : 'xbox');
export const padName = (i, family = 'xbox') => (i === null || i === undefined ? 'None' : PAD_NAMES[family][i] || `Button ${i + 1}`);
export const goodPad = (p) => !!p && Object.keys(DEFAULT_PAD).every((a) => p[a] === null || (Number.isInteger(p[a]) && p[a] >= 0 && p[a] < 24));

// Some devices do not use the standard layout: a Legion Go shows up as two of them with one half detached or FPS mode on.
// On those the D-pad is one axis, the tenth, in eight steps clockwise from up, and an axis may rest at one end. So an
// axis only counts as a stick once it has been seen near the middle.
const HAT = [1 << 12, 1 << 12 | 1 << 15, 1 << 15, 1 << 15 | 1 << 13, 1 << 13, 1 << 13 | 1 << 14, 1 << 14, 1 << 14 | 1 << 12];
const centered = new Map();
function odd(pad) {
  const key = `${pad.index}|${pad.id}`, seen = centered.get(key) || centered.set(key, [false, false]).get(key), at = ((pad.axes[9] ?? 9) + 1) * 3.5, k = Math.round(at);
  const [x, y] = [0, 1].map((i) => { const v = pad.axes[i] ?? 0; seen[i] ||= Math.abs(v) < 0.3; return seen[i] ? v : 0; });
  return { x, y, hat: Math.abs(at - k) < 0.1 ? HAT[k] || 0 : 0 };
}
function readOne(pad) {
  const { x = 0, y = 0, hat: mask0 } = pad.mapping === '' ? odd(pad) : { x: pad.axes[0], y: pad.axes[1], hat: 0 }; let mask = mask0;
  // Triggers are analog and rest a little above zero on worn pads, so they need a real pull.
  pad.buttons.forEach((b, i) => { if (i < 24 && (i === 6 || i === 7 ? b.value > 0.35 : b.pressed || b.value > 0.5)) mask |= 1 << i; });
  return { mask, x, y };
}
// The stick as one direction at a time. It lets go later than it takes hold, so a resting thumb does not stutter.
function tilt(x, y, was) {
  const across = Math.abs(x) > Math.abs(y), far = Math.max(Math.abs(x), Math.abs(y)), dir = across ? (x < 0 ? BTN.LEFT : BTN.RIGHT) : (y < 0 ? BTN.UP : BTN.DOWN);
  return far > 0.55 || (far > 0.35 && was === dir) ? dir : 0;
}

// Collects buttons from any number of sources into one bitmask per tick.
export class Input {
  constructor() {
    this.held = new Map(); // source name -> bits
    this.latch = 0; // taps shorter than a tick still count
    this.enabled = () => false; // the game turns this on during a match
    this.setKeys(structuredClone(DEFAULT_KEYS));
    this.pad = { ...DEFAULT_PAD };
    this.family = 'xbox'; // which names to show for the buttons
    this.connected = false;
    this.padAt = this.keyAt = -Infinity; // when a controller and the keyboard were last used
    this.seats = null; // two players on this screen: see sit()
    this.stick = 0; this.padHeld = 0; this.menuWas = 0; this.dirWas = 0; this.repeatAt = 0;
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return; // typing, or moving a slider
      this.keyAt = performance.now();
      const seat = this.seats?.find((s) => s.map?.has(e.code)), bit = this.seats ? seat?.map.get(e.code) : this.map.get(e.code);
      if (!bit || !this.enabled() || ((e.ctrlKey || e.metaKey || e.altKey) && !/^(Control|Alt)/.test(e.code))) return;
      e.preventDefault();
      if (!e.repeat) this.press('key:' + e.code, bit, seat);
    });
    addEventListener('keyup', (e) => this.release('key:' + e.code));
    // Mouse: left swaps, right rotates. The pointer's position is never used. Browsers also send mouse events
    // after a tap, so those are told apart by the pointer event that comes first.
    const MOUSE = { 0: BTN.SWAP, 2: BTN.ROTATE };
    let touch = false;
    addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; }, true);
    addEventListener('mousedown', (e) => { if (!touch && (this.seats ? this.seats.some((s) => s.kind === 'keys') : !this.fakeMouse()) && MOUSE[e.button] && this.enabled() && e.target?.id === 'view') this.press('mouse' + e.button, MOUSE[e.button], this.seats?.find((s) => s.kind === 'keys')); });
    addEventListener('mouseup', (e) => this.release('mouse' + e.button));
    addEventListener('contextmenu', (e) => { if (this.enabled() || e.target?.id === 'view') e.preventDefault(); });
    addEventListener('blur', () => this.clear());
  }
  setKeys(keys) {
    this.keys = keys;
    this.map = toMap(keys);
  }
  // Give a key to an action. Whoever had it gets this action's old key, so nothing is left unbound.
  bind(action, slot, code) {
    const old = this.keys[action][slot];
    for (const codes of Object.values(this.keys)) codes.forEach((c, i) => { if (c === code) codes[i] = old; });
    this.keys[action][slot] = code;
    this.setKeys(this.keys);
  }
  bindPad(action, button) {
    const old = this.pad[action];
    for (const a in this.pad) if (this.pad[a] === button) this.pad[a] = old;
    this.pad[action] = button;
  }
  is(action, code) { return this.keys[action].includes(code); }

  press(source, bit, to = this) { to.held.set(source, bit); to.latch |= bit; }
  release(source) { this.held.delete(source); for (const s of this.seats || []) s.held.delete(source); }

  // Two players on this screen, or null for one. who: for each player 'keys', 'left' or 'right' (halves of the keyboard),
  // or the number of a controller.
  sit(who) {
    this.seats = who && who.map((w) => ({ held: new Map(), latch: 0, stick: 0, wait: 0, ...(typeof w === 'number' ? { kind: 'pad', pad: w } : { kind: w, keys: HALVES[w] || this.keys, map: toMap(HALVES[w] || this.keys) }) }));
    this.clear();
  }
  // What a button is called for one of the two players.
  seatKey(i, action) { const s = this.seats[i]; return s.kind === 'pad' ? padName(this.pad[action], padFamily(this.gamepad(s.pad)?.id)) : keyName(s.keys[action].find(Boolean)); }
  // What the browser reports, for the Options page: the names of the controllers, or null if this page may not look.
  found() { try { return [...navigator.getGamepads() || []].filter((p) => p && p.connected !== false).map((p) => p.id.replace(/\s*\(.*$/, '').trim() || 'Controller'); } catch { return null; } }
  gamepad(n) { try { return [...navigator.getGamepads?.() || []].find((p) => p && p.connected !== false && p.index === n); } catch { return null; } }
  seatPad(s) {
    const p = this.gamepad(s.pad); if (!p) return 0;
    const { mask, x, y } = readOne(p); s.stick = tilt(x, y, s.stick); let b = s.stick;
    for (const a in this.pad) if (BTN[a] && this.pad[a] !== null && mask >> this.pad[a] & 1) b |= BTN[a];
    return b;
  }
  seatBits(i) {
    const s = this.seats[i], now = s.kind === 'pad' ? this.seatPad(s) : 0; s.wait &= now;
    let b = s.latch | (now & ~s.wait); s.latch = 0; for (const v of s.held.values()) b |= v; return b;
  }
  // Buttons just pressed, for each controller on its own: [[controller, buttons]]. For the page where players join.
  padsPressed() {
    let list = []; try { list = [...navigator.getGamepads?.() || []]; } catch { /* as above */ }
    this.eachWas ||= new Map(); const out = [];
    for (const p of list) { if (!p || p.connected === false) continue; const { mask } = readOne(p), fresh = mask & ~(this.eachWas.get(p.index) ?? mask); this.eachWas.set(p.index, mask); if (fresh) out.push([p.index, fresh]); }
    return out;
  }
  // Also ignores controller buttons that are down right now until they are let go, so a press that
  // closed a menu does not carry over into the game.
  clear() { this.held.clear(); this.latch = 0; this.padHeld = this.padBits(); for (const s of this.seats || []) { s.held.clear(); s.latch = 0; s.wait = s.kind === 'pad' ? this.seatPad(s) : 0; } }

  // Everything held on any controller: a bit per button, plus the left stick as directions.
  readPad() {
    let list = [], mask = 0, x = 0, y = 0;
    try { list = navigator.getGamepads?.() || []; } catch { /* this page may not read controllers */ }
    this.connected = false;
    for (const pad of list) {
      if (!pad || pad.connected === false) continue;
      const { mask: m, x: ax, y: ay } = readOne(pad);
      if (Math.hypot(ax, ay) > Math.hypot(x, y)) { x = ax; y = ay; }
      if (!this.connected || m || Math.hypot(ax, ay) > 0.6) this.family = padFamily(pad.id);
      this.connected = true; mask |= m;
    }
    this.stick = tilt(x, y, this.stick);
    if (mask || this.stick) this.padAt = performance.now();
    return { mask, stick: this.stick };
  }
  // Steam can send a mouse click along with a controller button: on a Deck's desktop layout R2 is also a left click and
  // L2 a right one, so raising the stack would swap too. Clicks only count for someone playing with the keyboard:
  // never while a controller is in use, and after that not until a key is pressed well clear of any button.
  fakeMouse() {
    this.readPad();
    let pulled = false;
    try { pulled = [...navigator.getGamepads?.() || []].some((p) => p && (p.buttons[6]?.value > 0.02 || p.buttons[7]?.value > 0.02)); } catch { /* as above */ }
    return pulled || (this.padAt > -Infinity && this.keyAt < this.padAt + 500);
  }
  padBits() {
    const { mask, stick } = this.readPad();
    let b = stick;
    for (const a in this.pad) if (BTN[a] && this.pad[a] !== null && mask >> this.pad[a] & 1) b |= BTN[a];
    return b;
  }
  // For menus, once per frame: buttons pressed since last time, and directions, which repeat while held.
  padPressed(now = performance.now()) {
    const { mask, stick } = this.readPad(), was = this.menuWas;
    const dirs = stick | (mask >> 12 & 1 && BTN.UP) | (mask >> 13 & 1 && BTN.DOWN) | (mask >> 14 & 1 && BTN.LEFT) | (mask >> 15 & 1 && BTN.RIGHT);
    let move = dirs & ~this.dirWas;
    if (dirs !== this.dirWas) this.repeatAt = now + 380; else if (dirs && now >= this.repeatAt) { move = dirs; this.repeatAt = now + 110; }
    this.menuWas = mask; this.dirWas = dirs;
    return { fresh: mask & ~was, move, any: !!(mask || stick) };
  }

  bits() {
    const now = this.padBits();
    this.padHeld &= now;
    let b = this.latch | (now & ~this.padHeld);
    this.latch = 0;
    for (const v of this.held.values()) b |= v;
    return b;
  }
}
