// The cast of the active theme. Everything else asks here, never the theme folder directly.
import { THEMES, ACTIVE } from '../themes/index.js';

export const { PLAYABLE, BOSS } = THEMES[ACTIVE];
const all = new Map(Object.values(THEMES).flatMap((t) => [...t.PLAYABLE, t.BOSS]).map((c) => [c.id, c]));
export const who = (id) => all.get(id) || PLAYABLE[0];
export const isPlayable = (id) => PLAYABLE.some((c) => c.id === id);
export const canPlay = (id) => isPlayable(id) || id === BOSS.id; // the boss can be unlocked, see bossOpen in unlocks.js
