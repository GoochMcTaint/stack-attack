// Profile pictures. Plain data, so a match server can check what a player says theirs is. Drawn in src/client/pictures.js.
//
// face: what is on it.  back: its two background colors; a character's own if left out.
// unlock: what earns it, the same as for collectibles (see items.js). Without one it is free from the start.
// secret: not shown or counted until it is owned.
import { PLAYABLE, BOSS } from './roster.js';

export const PICTURES = [
  ...PLAYABLE.map((c) => ({ id: `pic-${c.id}`, name: c.name, face: ['hero', c.id] })),
  { id: 'pic-tile-frog', name: 'Frog tile', face: ['tile', 3], back: ['#1f6b2a', '#154a1e'], unlock: { type: 'beat', times: 3 } },
  { id: 'pic-tile-snake', name: 'Snake tile', face: ['tile', 2], back: ['#8a5a08', '#5f3d04'], unlock: { type: 'chain', n: 3 } },
  { id: 'pic-tile-bird', name: 'Bird tile', face: ['tile', 1], back: ['#174a94', '#0f336a'], unlock: { type: 'combo', n: 5 } },
  { id: 'pic-tile-gorilla', name: 'Gorilla tile', face: ['tile', 0], back: ['#8c1f1c', '#611312'], unlock: { type: 'score', n: 7500 } },
  { id: 'pic-snowflake', name: 'Snowflake', face: ['power', 'freeze'], back: ['#6fd6ff', '#2f93cc'], unlock: { type: 'streak', n: 5 } },
  { id: 'pic-bomb', name: 'Bomb', face: ['power', 'bomb'], back: ['#ff7a4a', '#b5361d'], unlock: { type: 'powers', n: 75 } },
  { id: 'pic-speed', name: 'Speed up', face: ['power', 'surge'], back: ['#ffb52e', '#b86a08'], unlock: { type: 'fast', seconds: 45 } },
  { id: 'pic-stone', name: 'Stone', face: ['stone'], back: ['#5a5470', '#3a3550'], unlock: { type: 'beat', times: 15 } },
  { id: 'pic-star', name: 'Gold star', face: ['star'], back: ['#5b3fa0', '#3b2a6a'], unlock: { type: 'score', n: 25000 } },
  { id: 'pic-silver', name: 'Silver shield', face: ['rank', 'Silver'], back: ['#4a5a86', '#2f3c60'], unlock: { type: 'rank', metal: 'Silver' } },
  { id: 'pic-gold', name: 'Gold shield', face: ['rank', 'Gold'], back: ['#7a2a1c', '#521a12'], unlock: { type: 'rank', metal: 'Gold' } },
  { id: 'pic-diamond', name: 'Diamond', face: ['rank', 'Diamond'], back: ['#3a1b62', '#241040'], unlock: { type: 'rank', metal: 'Diamond' } },
  { id: 'pic-mossgrin', name: BOSS.name, face: ['hero', BOSS.id], secret: true, unlock: { type: 'story', level: 'hard' } },
];
export const cleanPicture = (id, or = PICTURES[0].id) => (PICTURES.some((p) => p.id === id) ? id : or);
