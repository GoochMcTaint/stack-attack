// Adventure perks. Each line has tiers that must be taken in order: the second is only offered once you own
// the first. Plain data and arithmetic: apply() turns what a player owns into the numbers Board reads (its mods).
// To add a perk: give it a line or a tier here, have it set something in mods, and draw its icon in
// src/client/icons.js.
export const LINES = [
  { id: 'bomb', name: 'Bigger Bombs', tiers: ['Bombs clear an area 5 wide and 3 tall.', 'Bombs clear an area 5 wide and 5 tall.', 'Bombs clear an area 7 wide and 5 tall.'], set: (m, t) => { m.bombW = [2, 2, 3][t - 1]; m.bombH = [1, 2, 2][t - 1]; } },
  { id: 'chain', name: 'Chain Master', tiers: ['Chains score as if they were 1 link longer.', 'Chains score as if they were 2 links longer.'], set: (m, t) => { m.links = t; } },
  { id: 'ward', name: 'Stone Ward', tiers: ['Blocks the first stone sent at you each battle.', 'Blocks the first 2 stones sent at you each battle.', 'Blocks the first 4 stones sent at you each battle.'], set: (m, t) => { m.ward = [1, 2, 4][t - 1]; } },
  { id: 'heavy', name: 'Heavy Hitter', tiers: ['Stone you send is 1 block bigger.', 'Stone you send is 2 blocks bigger.', 'Stone you send is 4 blocks bigger.'], set: (m, t) => { m.heavy = [1, 2, 4][t - 1]; } },
  { id: 'slow', name: 'Slow Rise', tiers: ['Your stack rises 15% slower.', 'Your stack rises 30% slower.', 'Your stack rises 45% slower.'], set: (m, t) => { m.rise = [85, 70, 55][t - 1]; } },
  { id: 'score', name: 'High Roller', tiers: ['Every point you score is worth 50% more.', 'Every point you score is worth double.'], set: (m, t) => { m.score = [150, 200][t - 1]; } },
  { id: 'luck', name: 'Lucky Finds', tiers: ['Power-ups turn up 50% more often.', 'Power-ups turn up twice as often, and you start each battle holding one.'], set: (m, t) => { m.luck = t; } },
  { id: 'encore', name: 'Encore', tiers: ['10% chance to keep a power-up after using it.', '20% chance to keep a power-up after using it.'], set: (m, t) => { m.encore = t * 10; } },
  { id: 'pinball', name: 'Pinball Wizard', tiers: ['Your pinball lasts 8 seconds or 16 blocks.', 'Your pinball lasts 12 seconds or 26 blocks.'], set: (m, t) => { m.ballTicks = [480, 720][t - 1]; m.ballBlocks = [16, 26][t - 1]; } },
  { id: 'bond', name: 'Color Bond', tiers: ['Pick a color. Every 3rd match with it sends 3 extra stone.', 'Every 2nd match with your color sends 3 extra stone.'], set: (m, t, color) => { m.bond = color; m.bondEvery = [3, 2][t - 1]; } },
  { id: 'eater', name: 'Stone Eater', tiers: ['Every 12 blocks of stone you break give you a power-up.', 'Every 6 blocks of stone you break give you a power-up.'], set: (m, t) => { m.eater = [12, 6][t - 1]; } },
  { id: 'stand', name: 'Last Stand', tiers: ['Stone you send is 4 blocks bigger while your stack is near the top.', 'Stone you send is 8 blocks bigger while your stack is near the top.'], set: (m, t) => { m.stand = t * 4; } },
  { id: 'patience', name: 'Patience', tiers: ['Your next chain sends 1 more stone for every 5 seconds you go without raising your stack, up to 8.'], set: (m) => { m.patience = 300; } },
  { id: 'glass', name: 'Glass Cannon', tiers: ['You send double stone, but your stack rises 50% faster.'], set: (m) => { m.double = true; m.rise = Math.round((m.rise ?? 100) * 1.5); } }, // after Slow Rise, so they combine
];
export const line = (id) => LINES.find((l) => l.id === id);
export const PERK_COUNT = LINES.reduce((n, l) => n + l.tiers.length, 0);
const ROMAN = ['', ' II', ' III'];
export const perkName = (id, tier) => line(id).name + ROMAN[tier - 1];
export const perkText = (id, tier) => line(id).tiers[tier - 1];

// owned: { line id: tier }. Unknown lines and impossible tiers in a damaged save are dropped.
export function cleanPerks(owned) {
  const out = {};
  for (const l of LINES) { const t = owned?.[l.id]; if (Number.isInteger(t) && t >= 1) out[l.id] = Math.min(t, l.tiers.length); }
  return out;
}
// bond: the color picked for Color Bond.
export function apply(owned, bond = 0) {
  const mods = {};
  for (const [id, t] of Object.entries(cleanPerks(owned))) line(id).set(mods, t, bond);
  return mods;
}

// Three different lines, each at its next tier. Upgrades come up a little more often than new lines,
// and as soon as any upgrade is possible there is always at least one.
// skip: lines to leave out while there are enough others, so new choices are really new.
export function offer(owned, rng, skip = [], n = 3) {
  const all = LINES.filter((l) => (owned[l.id] || 0) < l.tiers.length), rest = all.filter((l) => !skip.includes(l.id)), open = rest.length < n ? all : rest, up = open.filter((l) => owned[l.id]), out = [];
  const draw = (from) => {
    const total = from.reduce((s, l) => s + (owned[l.id] ? 3 : 2), 0); let r = rng.int(total);
    const pick = from.find((l) => (r -= owned[l.id] ? 3 : 2) < 0); out.push(pick.id);
  };
  if (up.length) draw(up);
  while (out.length < Math.min(n, open.length)) draw(open.filter((l) => !out.includes(l.id)));
  for (let i = out.length - 1; i > 0; i--) { const j = rng.int(i + 1); [out[i], out[j]] = [out[j], out[i]]; } // the upgrade is not always first
  return out;
}
