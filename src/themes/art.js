// The graphics half of the theme list, kept apart so the server never loads it.
import * as sprites from './jungle/art.js';
import * as blocks from './jungle/blocks.js';
import * as scenes from './jungle/scenes.js';
import * as endings from './jungle/endings.js';
import * as props from './jungle/props.js';
import * as mats from './jungle/mats.js';
import * as story from './jungle/story.js';
import * as names from './jungle/names.js';

export const ART = { jungle: { ...sprites, ...blocks, ...scenes, ...endings, ...props, ...mats, ...story, ...names } };
