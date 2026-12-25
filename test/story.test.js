import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYABLE, BOSS } from '../src/shared/roster.js';
import { OPENINGS, HALFWAY, FACEOFF, BANTER, LAST_WORDS } from '../src/themes/jungle/story.js';
import { PROPS } from '../src/themes/jungle/props.js';
import { MATS } from '../src/themes/jungle/mats.js';

const ids = [...PLAYABLE.map((c) => c.id), BOSS.id], ACTS = ['stone', 'quake', 'hop', 'in', 'eyes', 'dark'];

test('everyone has an opening, a halfway scene, a face-off and a play mat', () => {
  for (const id of ids) {
    assert.equal(typeof MATS[id], 'function', `${id} mat`);
    for (const set of [OPENINGS, HALFWAY, FACEOFF]) {
      const s = set[id]; assert.ok(s && s.lines.length && id in s.cast, id); assert.ok(ids.includes(s.place)); if (s.props) assert.ok(PROPS[s.props], s.props);
      for (const l of s.lines) { assert.ok(l.say.length > 0 && l.say.length <= 110, `${id}: ${l.say}`); if (l.act) assert.ok(ACTS.includes(l.act), l.act); if (l.who && !l.hidden) assert.ok(l.who in s.cast, `${l.who} speaks but is not there`); }
    }
  }
});

test('every pair has something to say, and it fits its bubble', () => {
  for (const rival of PLAYABLE.map((c) => c.id)) for (const hero of ids) if (rival !== hero) { const b = BANTER[rival]?.[hero]; assert.equal(b?.length, 2, `${rival} meets ${hero}`); for (const say of b) assert.ok(say.length <= 80, say); }
  for (const id of ids) assert.equal(LAST_WORDS[id].length, 2);
});
