import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, SLOTS, cleanWear } from '../src/shared/items.js';
import { WARDROBE } from '../src/client/wardrobe.js';
import { pixelsFor, walkerPixels } from '../src/client/characters.js';
import { PLAYABLE, BOSS } from '../src/shared/roster.js';

test('only known items count, one for each slot', () => {
  assert.deepEqual(cleanWear(['shades', 'nope', 'shades', 'redcap', 7, null]), ['shades', 'redcap']);
  for (const bad of [null, undefined, 'shades', {}, 5]) assert.deepEqual(cleanWear(bad), []);
  for (const k of ITEMS) { assert.ok(SLOTS.some(([s]) => s === k.slot)); assert.equal(typeof WARDROBE[k.id].paint, 'function'); }
});

test('every item shows on every animal, standing and in portrait, and the boss stays bare', () => {
  for (const c of PLAYABLE) for (const k of ITEMS) {
    assert.notDeepEqual(pixelsFor(c.id, 'normal', [k.id]).p, pixelsFor(c.id).p, `${k.id} on ${c.id}`);
    assert.notDeepEqual(walkerPixels(c.id, 1, 'normal', [k.id]).p, walkerPixels(c.id, 1).p);
  }
  assert.deepEqual(pixelsFor(BOSS.id, 'normal', ['redcap']).p, pixelsFor(BOSS.id).p);
});
