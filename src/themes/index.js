// Themes. Each is a folder with the same five files:
//   cast.js    PLAYABLE and BOSS: names, lines, stage colors (plain data, shared with the server)
//   art.js     DRAW and ANCHORS: the character sprites
//   blocks.js  PALETTE, FACES and STONE: the blocks on the board
//   scenes.js  SCENES and TITLE: the backgrounds
//   endings.js ENDINGS: what each character does after finishing Story
// To add one: copy the jungle folder, change it, then list it here and in art.js next door.
// Character ids must be unique across themes. ACTIVE picks what the game uses.
import * as jungle from './jungle/cast.js';

export const THEMES = { jungle };
export const ACTIVE = 'jungle';
