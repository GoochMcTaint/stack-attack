// The player's rank, from Wood 5 up to Diamond 1. Won battles earn points; every 100 is one step up.
// Plain arithmetic: the points live in the progress object (see unlocks.js) and the client draws the rest.
export const METALS = ['Wood', 'Bronze', 'Iron', 'Silver', 'Gold', 'Diamond'];
export const STEP = 100;
const TOP = METALS.length * 5 - 1;
const at = (metal, n) => (METALS.indexOf(metal) * 5 + 5 - n) * STEP; // points where a rank begins
export const FREE_TOP = at('Gold', 3) + STEP - 1; // as far as Easy and Medium can take you
export const NO_BOSS_TOP = at('Diamond', 1) - 1; // Diamond 1 needs Mossgrin beaten on Hard

export function rankOf(points) {
  const i = Math.max(0, Math.min(TOP, Math.floor(points / STEP))), metal = Math.floor(i / 5), n = 5 - i % 5;
  return { index: i, metal, n, name: `${METALS[metal]} ${n}`, into: i === TOP ? STEP : points - i * STEP };
}

// What a battle is worth: difficulty first, then stars for the score, then the longest chain. The boss counts double.
const WIN = { easy: 14, medium: 24, hard: 36 }, LOSS = 8;
export const worth = ({ level, stars, chain, boss }) => WIN[level] * (boss ? 2 : 1) + (stars - 1) * 6 + Math.min(10, Math.max(0, chain - 1) * 2);

// The points after a battle. A loss costs a little, but never your metal.
export function rankAfter(points, { won, level, stars, chain, boss }, bossBeaten) {
  if (!won) return Math.max(Math.floor(points / (STEP * 5)) * STEP * 5, points - LOSS);
  const top = Math.min(level === 'hard' ? Infinity : FREE_TOP, bossBeaten ? TOP * STEP : NO_BOSS_TOP);
  return Math.max(points, Math.min(top, points + worth({ level, stars, chain, boss })));
}
// What stands in the way right now, if anything does.
export const rankHint = (points, bossBeaten) => (points === NO_BOSS_TOP && !bossBeaten ? 'Beat Mossgrin on Hard to reach Diamond 1.' : points === FREE_TOP ? 'Win on Hard to climb past Gold 3.' : '');
