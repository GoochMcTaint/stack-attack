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
    this.stick = 0; this.padHeld = 0; this.menuWas = 0; this.dirWas = 0; this.repeatAt = 0;
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return; // typing, or moving a slider
      this.keyAt = performance.now();
      const bit = this.map.get(e.code);
      if (!bit || !this.enabled() || ((e.ctrlKey || e.metaKey || e.altKey) && !/^(Control|Alt)/.test(e.code))) return;
      e.preventDefault();
      if (!e.repeat) this.press('key:' + e.code, bit);
    });
    addEventListener('keyup', (e) => this.release('key:' + e.code));
    // Mouse: left swaps, right rotates. The pointer's position is never used. Browsers also send mouse events
    // after a tap, so those are told apart by the pointer event that comes first.
    const MOUSE = { 0: BTN.SWAP, 2: BTN.ROTATE };
    let touch = false;
    addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; }, true);
    addEventListener('mousedown', (e) => { if (!touch && !this.fakeMouse() && MOUSE[e.button] && this.enabled() && e.target?.id === 'view') this.press('mouse' + e.button, MOUSE[e.button]); });
    addEventListener('mouseup', (e) => this.release('mouse' + e.button));
    addEventListener('contextmenu', (e) => { if (this.enabled() || e.target?.id === 'view') e.preventDefault(); });
    addEventListener('blur', () => this.clear());
  }
  setKeys(keys) {
    this.keys = keys;
    this.map = new Map();
    for (const [action, codes] of Object.entries(keys)) for (const c of codes) if (c && BTN[action]) this.map.set(c, BTN[action]);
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

  press(source, bit) { this.held.set(source, bit); this.latch |= bit; }
  release(source) { this.held.delete(source); }
  // Also ignores controller buttons that are down right now until they are let go, so a press that
  // closed a menu does not carry over into the game.
  clear() { this.held.clear(); this.latch = 0; this.padHeld = this.padBits(); }

  // Everything held on any controller: a bit per button, plus the left stick as directions.
  readPad() {
    let list = [], mask = 0, x = 0, y = 0;
    try { list = navigator.getGamepads?.() || []; } catch { /* this page may not read controllers */ }
    this.connected = false;
    for (const pad of list) {
      if (!pad || pad.connected === false) continue;
      let m = 0;
      // Triggers are analog and rest a little above zero on worn pads, so they need a real pull.
      pad.buttons.forEach((b, i) => { if (i < 24 && (i === 6 || i === 7 ? b.value > 0.35 : b.pressed || b.value > 0.5)) m |= 1 << i; });
      const [ax = 0, ay = 0] = pad.axes;
      if (Math.hypot(ax, ay) > Math.hypot(x, y)) { x = ax; y = ay; }
      if (!this.connected || m || Math.hypot(ax, ay) > 0.6) this.family = padFamily(pad.id);
      this.connected = true; mask |= m;
    }
    // One direction at a time, and it lets go later than it takes hold, so a resting thumb does not stutter.
    const across = Math.abs(x) > Math.abs(y), far = Math.max(Math.abs(x), Math.abs(y));
    const dir = across ? (x < 0 ? BTN.LEFT : BTN.RIGHT) : (y < 0 ? BTN.UP : BTN.DOWN);
    this.stick = far > 0.55 || (far > 0.35 && this.stick === dir) ? dir : 0;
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
