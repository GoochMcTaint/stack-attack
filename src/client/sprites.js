// Small drawing helpers, and what each power-up is called and does.
export const oval = (g, x, y, rx, ry, fill, rot = 0) => {
  g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fillStyle = fill; g.fill();
};
export const box = (g, x, y, w, h, r, fill) => {
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill();
};
export const POWER_LOOK = [ // same order as POWERS in config.js
  { name: 'Freeze', hit: 'Frozen!', mine: false, about: 'Locks your rival’s selector in ice for 1 second. Throw it when they are close to the top or in the middle of a chain.', color: '#6fdcff', deep: '#1b6fa8' },
  { name: 'Bomb', hit: 'Boom!', mine: true, about: 'Clears a 3 by 3 square from the fullest part of your board, and cracks any stone it touches. Save it for when your stack is tall.', color: '#ff7a4a', deep: '#a32a12' },
  { name: 'Scramble', hit: 'Scrambled!', mine: false, about: 'Shuffles your rival’s blocks, so any chain they were setting up is gone.', color: '#cf8dff', deep: '#6a2fa8' },
  { name: 'Speed up', hit: 'Speed up!', mine: false, about: 'Makes your rival’s stack surge upward for 5 seconds. Clearing blocks does not pause it.', color: '#ffd23d', deep: '#a86a00' },
  { name: 'Vines', hit: 'Tangled!', mine: false, about: 'Ties up a whole row of your rival’s board. Those blocks cannot be swapped or matched until your rival makes a match right above or below them.', color: '#8fe05a', deep: '#2c7a2a' },
  { name: 'Colorblind', hit: 'Colorblind!', mine: false, about: 'Turns every tile on your rival’s board black and white for 6 seconds. They have to go by the faces alone.', color: '#ffffff', deep: '#4a4a58' },
  { name: 'Pinball', hit: 'Pinball!', mine: true, about: 'Drops a steel ball onto your board. It bounces around for 5 seconds or until it has smashed 10 blocks, and cracks any stone it hits.', color: '#ffb0d8', deep: '#8c2266' },
  { name: 'Petrify', hit: 'Petrified!', mine: false, secret: true, about: '', color: '#dfe4ea', deep: '#4d5562' }, // the boss’s own: kept off the Powers page
];
