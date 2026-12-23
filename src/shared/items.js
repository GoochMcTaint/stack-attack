// Collectibles. Plain data with no graphics, so the match server can check what a player says they wear.
// The drawings are in src/client/wardrobe.js, by id. One item per slot.
export const SLOTS = [['eyewear', 'Eyewear'], ['hats', 'Hats'], ['clothes', 'Clothes'], ['accessories', 'Accessories']];
export const ITEMS = [
  { id: 'shades', slot: 'eyewear', name: 'Sunglasses' },
  { id: 'redcap', slot: 'hats', name: 'Red cap' },
  { id: 'plaintee', slot: 'clothes', name: 'Plain tee' },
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
