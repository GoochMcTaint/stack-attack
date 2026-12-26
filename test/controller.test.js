import test from 'node:test';
import assert from 'node:assert/strict';
import { BTN } from '../src/core/config.js';

// Just enough browser for the input module.
globalThis.addEventListener ??= () => {};
globalThis.HTMLInputElement ??= class {};
let pads = [];
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
const { HALVES, upgradeKeys, upgradePad, DEFAULT_KEYS, Input, DEFAULT_PAD, padName, padFamily, goodPad } = await import('../src/client/input.js');
const pad = (down = [], axes = [0, 0], id = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)') => ({ id, axes, connected: true, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })) });

test('default layout: A swaps, X rotates, B uses the power, Y the special, right trigger raises', () => {
  const i = new Input();
  for (const [n, bit] of [[0, BTN.SWAP], [2, BTN.ROTATE], [1, BTN.POWER], [7, BTN.RAISE], [3, BTN.SPECIAL], [14, BTN.LEFT], [12, BTN.UP]]) { pads = [pad([n])]; assert.equal(i.bits(), bit); }
  for (const n of [4, 5, 6]) { pads = [pad([n])]; assert.equal(i.bits(), 0); }
  pads = [pad()]; pads[0].buttons[7] = { pressed: true, value: 0.1 }; assert.equal(i.bits(), 0, 'a worn trigger at rest does nothing');
});

test('PlayStation pads get their own names in the same places', () => {
  for (const id of ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', '054c-09cc-Wireless Controller', 'Wireless Controller']) assert.equal(padFamily(id), 'playstation', id);
  assert.equal(padFamily('Xbox Wireless Controller'), 'xbox'); assert.equal(padFamily('Xbox 360 Controller (XInput STANDARD GAMEPAD)'), 'xbox');
  const names = (f) => ['SWAP', 'ROTATE', 'POWER', 'RAISE'].map((a) => padName(DEFAULT_PAD[a], f));
  assert.deepEqual(names('xbox'), ['A', 'X', 'B', 'RT']); assert.deepEqual(names('playstation'), ['Cross', 'Square', 'Circle', 'R2']);
});

test('rebinding swaps with whoever had the button, and only sane saves load', () => {
  const i = new Input(); i.bindPad('SWAP', 2);
  assert.equal(i.pad.SWAP, 2); assert.equal(i.pad.ROTATE, 0);
  pads = [pad([2])]; assert.equal(i.bits(), BTN.SWAP);
  assert.ok(goodPad(i.pad)); assert.ok(!goodPad({ SWAP: 0 })); assert.ok(!goodPad({ ...i.pad, SWAP: 'x' })); assert.ok(!goodPad(null));
  assert.equal(DEFAULT_PAD.SWAP, 0);
});

test('stick: one direction at a time, steady near the edge', () => {
  const i = new Input(), at = (x, y) => { pads = [pad([], [x, y])]; return i.bits(); };
  assert.equal(at(0.3, 0), 0); assert.equal(at(0.7, 0.6), BTN.RIGHT); assert.equal(at(0.45, 0), BTN.RIGHT); assert.equal(at(0.2, 0), 0); assert.equal(at(0.45, 0), 0); assert.equal(at(0, -1), BTN.UP);
});

test('a button held through a menu is ignored until it is let go', () => {
  const i = new Input(); pads = [pad([0])]; i.clear();
  assert.equal(i.bits(), 0); assert.equal(i.bits(), 0);
  pads = [pad()]; assert.equal(i.bits(), 0); pads = [pad([0])]; assert.equal(i.bits(), BTN.SWAP);
});

test('a page that may not read controllers still runs', () => {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => { throw new Error('SecurityError'); } } });
  assert.equal(new Input().bits(), 0);
});

test('a mouse click that Steam sends along with a trigger is ignored, but keyboard players keep their mouse', () => {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => pads } });
  const real = performance.now, at = (t) => { performance.now = () => t; };
  try {
    const i = new Input(); pads = []; at(0); assert.equal(i.fakeMouse(), false, 'no controller at all');
    pads = [pad()]; assert.equal(i.fakeMouse(), false, 'one plugged in but never touched');
    pads[0].buttons[7] = { pressed: false, value: 0.05 }; assert.equal(i.fakeMouse(), true, 'the click can come before the trigger is fully down');
    pads = [pad([7])]; at(1000); assert.equal(i.fakeMouse(), true); assert.equal(i.bits(), BTN.RAISE);
    pads = [pad()]; at(60000); assert.equal(i.fakeMouse(), true, 'still on the controller');
    i.keyAt = 1010; assert.equal(i.fakeMouse(), true, 'a key sent along with the button does not count'); i.keyAt = 50000; assert.equal(i.fakeMouse(), false, 'back on the keyboard');
  } finally { performance.now = real; }
});

test('controls saved before specials had a button keep working and get a free one', () => {
  const { SPECIAL: a, ...pad } = DEFAULT_PAD, { SPECIAL: b, ...keys } = structuredClone(DEFAULT_KEYS);
  assert.equal(upgradePad(pad).SPECIAL, 3); assert.ok(goodPad(upgradePad(pad))); assert.equal(upgradePad({ ...pad, SWAP: 3 }).SPECIAL, 5);
  assert.deepEqual(upgradeKeys(keys).SPECIAL, b); keys.SWAP = ['KeyQ', 'KeyJ']; assert.deepEqual(upgradeKeys(keys).SPECIAL, ['KeyC', 'KeyF']);
});

test('two players on one screen never move each other', () => {
  const i = new Input(), two = (a, b) => { pads = [{ ...pad(a), index: 0 }, { ...pad(b), index: 1 }]; };
  two([], []); i.sit([1, 0]); two([0], [14]); assert.deepEqual([i.seatBits(0), i.seatBits(1)], [BTN.LEFT, BTN.SWAP]);
  two([0], []); i.clear(); assert.equal(i.seatBits(1), 0, 'a button held since before the match waits to be let go'); two([], []); i.seatBits(1); two([0], []); assert.equal(i.seatBits(1), BTN.SWAP);
  assert.equal(new Set(Object.values(HALVES).flatMap((h) => Object.values(h).flat())).size, 18, 'the halves of the keyboard share no key');
  i.sit(['left', 'right']); i.press('key:KeyF', BTN.SWAP, i.seats[0]); assert.deepEqual([i.seatBits(0), i.seatBits(1)], [BTN.SWAP, 0]); i.release('key:KeyF'); assert.equal(i.seatBits(0), 0);
  assert.equal(i.seatKey(0, 'SPECIAL'), 'T'); i.sit(['keys', 0]); assert.equal(i.seatKey(0, 'SPECIAL'), 'Q'); assert.equal(i.seatKey(1, 'SPECIAL'), 'Y'); i.sit(null); pads = [];
});

test('devices without the standard layout: a D-pad on one axis, and axes that rest at one end', () => {
  const raw = (id, axes, down = []) => ({ id, index: id === 'L' ? 0 : 1, mapping: '', connected: true, axes, buttons: Array.from({ length: 16 }, (_, k) => ({ pressed: down.includes(k), value: down.includes(k) ? 1 : 0 })) });
  const ax = (x, y, hat = 9 / 7) => [x, y, 0, 0, 0, 0, 0, 0, 0, hat], i = new Input();
  pads = [raw('L', ax(0, 0)), raw('R', ax(-1, -1))]; assert.equal(i.bits(), 0, 'the resting axis does not steer');
  pads = [raw('L', ax(1, 0)), raw('R', ax(-1, -1))]; assert.equal(i.bits(), BTN.RIGHT, 'nor does it drown out the real stick');
  for (const [hat, b] of [[-1, BTN.UP], [-3 / 7, BTN.RIGHT], [1 / 7, BTN.DOWN], [5 / 7, BTN.LEFT]]) { pads = [raw('L', ax(0, 0, hat)), raw('R', ax(-1, -1))]; assert.equal(i.bits(), b); }
  pads = [raw('L', ax(0, 0, 0)), raw('R', ax(-1, -1), [0])]; assert.equal(i.bits(), BTN.SWAP, 'an unused axis at zero is no direction');
  assert.deepEqual(i.found(), ['L', 'R']);
});
