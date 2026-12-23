import test from 'node:test';
import assert from 'node:assert/strict';
import { battle, rivals, STAGES } from '../src/shared/campaign.js';
import { PLAYABLE, BOSS, isPlayable } from '../src/shared/roster.js';
import { skillConfig } from '../src/ai/bot.js';

test('eight playable animals and one boss nobody can pick', () => {
  assert.equal(PLAYABLE.length, 8);
  assert.equal(new Set(PLAYABLE.map((c) => c.id)).size, 8);
  assert.equal(isPlayable(BOSS.id), false);
});

test('campaign: the seven others, never yourself, boss last', () => {
  for (const c of PLAYABLE) {
    const r = rivals(c.id);
    assert.equal(r.length, STAGES); assert.equal(new Set(r).size, STAGES);
    assert.ok(!r.includes(c.id)); assert.equal(r.at(-1), BOSS.id);
  }
});

test('campaign gets harder every battle, and higher difficulties are harder at every battle', () => {
  const at = (d, s) => battle('pip', d, s);
  for (const d of ['easy', 'medium', 'hard']) for (let s = 1; s < STAGES; s++) {
    assert.ok(at(d, s).skill > at(d, s - 1).skill); assert.ok(at(d, s).level >= at(d, s - 1).level); assert.ok(at(d, s).boost >= at(d, s - 1).boost);
    assert.ok(skillConfig(at(d, s).skill).think <= skillConfig(at(d, s - 1).skill).think);
  }
  for (let s = 0; s < STAGES; s++) { assert.ok(at('easy', s).skill < at('medium', s).skill); assert.ok(at('medium', s).skill < at('hard', s).skill); }
});
