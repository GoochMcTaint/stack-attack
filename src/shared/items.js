// Collectibles. Plain data with no graphics, so the match server can check what a player says they wear.
// The drawings are in src/client/wardrobe.js, by id. One item per slot.
//
// unlock: what earns it. Change these freely; the text players see is written from them (see unlocks.js).
//   { type: 'beat', times, level, rival }              win battles, against the CPU or in Adventure
//   { type: 'adventure', hero, level, flawless, heroes } finish Adventure; heroes: with this many different characters
//   { type: 'chain' | 'combo' | 'score', n }            reach it in one battle
//   { type: 'tutorial' }
// Everything but type is optional. level means that difficulty or a harder one.
export const SLOTS = [['eyewear', 'Eyewear'], ['hats', 'Hats'], ['clothes', 'Clothes'], ['accessories', 'Accessories']];
export const ITEMS = [
  { id: 'glasses', slot: 'eyewear', name: 'Glasses', unlock: { type: 'tutorial' } },
  { id: 'shades', slot: 'eyewear', name: 'Sunglasses', unlock: { type: 'beat', level: 'easy' } },
  { id: 'eyepatch', slot: 'eyewear', name: 'Eye patch', unlock: { type: 'beat', rival: 'snaps', level: 'medium' } },
  { id: 'roboteye', slot: 'eyewear', name: 'Robot eye', unlock: { type: 'chain', n: 4 } },
  { id: 'evileyes', slot: 'eyewear', name: 'Evil eyes', unlock: { type: 'beat', rival: 'mossgrin', level: 'medium' } },
  { id: 'redcap', slot: 'hats', name: 'Red cap', unlock: { type: 'beat', times: 5 } },
  { id: 'tophat', slot: 'hats', name: 'Top hat', unlock: { type: 'score', n: 25000 } },
  { id: 'santahat', slot: 'hats', name: 'Santa hat', unlock: { type: 'adventure', hero: 'boomer' } },
  { id: 'knighthelm', slot: 'hats', name: 'Knight helmet', unlock: { type: 'adventure', flawless: true } },
  { id: 'robothelm', slot: 'hats', name: 'Robot helmet', unlock: { type: 'adventure', level: 'hard' } },
  { id: 'plaintee', slot: 'clothes', name: 'Plain tee', unlock: { type: 'combo', n: 6 } },
  { id: 'overalls', slot: 'clothes', name: 'Overalls', unlock: { type: 'adventure', hero: 'dozer' } },
  { id: 'tuxedo', slot: 'clothes', name: 'Tuxedo', unlock: { type: 'beat', rival: 'jinx', level: 'hard' } },
  { id: 'robotsuit', slot: 'clothes', name: 'Robot costume', unlock: { type: 'adventure', heroes: 3 } },
];
// Anything unknown, or a second item for the same slot, is dropped.
export function cleanWear(list) {
  const out = [], used = new Set();
  for (const id of Array.isArray(list) ? list.slice(0, 20) : []) {
    const item = ITEMS.find((k) => k.id === id);
    if (item && !used.has(item.slot)) { used.add(item.slot); out.push(id); }
  }
  return out;
}
