// Blitz: get the highest score you can. A random rival keeps the pressure on, but theirs is never compared with yours:
// the only one to beat is your own best. Either the clock ends it or, in Survival, your third
// overflow. Overflowing never ends a timed round: the board is cleared and play goes on. Rules only, no graphics.
import { PLAYABLE } from './roster.js';

export const WAYS = { 3: { name: '3 Minutes', minutes: 3 }, 5: { name: '5 Minutes', minutes: 5 }, survival: { name: 'Survival', lives: 3 } };
const CPU = { easy: { skill: 0, level: 0 }, medium: { skill: 0.5, level: 1 }, hard: { skill: 1, level: 2 } };

// random: a number from 0 up to 1.
export function blitzBattle(hero, way, difficulty, random) {
  const pool = PLAYABLE.filter((c) => c.id !== hero), { minutes = 0, lives = 0 } = WAYS[way];
  return { rival: pool[Math.floor(random * pool.length)].id, ...CPU[difficulty], boost: 0, difficulty, way, blitz: { seconds: minutes * 60, lives } };
}
// Points for the second and third star.
const GOALS = {
  3: { easy: [5000, 9000], medium: [8000, 13000], hard: [14000, 24000] },
  5: { easy: [13000, 22000], medium: [20000, 32000], hard: [35000, 60000] },
  survival: { easy: [16000, 28000], medium: [27000, 45000], hard: [38000, 65000] },
};
export const blitzGoals = (way, difficulty) => GOALS[way][difficulty];
