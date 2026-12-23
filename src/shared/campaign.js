import { PLAYABLE, BOSS } from './roster.js';

export const STAGES = PLAYABLE.length; // seven rivals and the boss

// Bot skill per campaign: first battle, last rival, boss. See SKILL in src/ai/bot.js:
// 0 is the Easy CPU, 0.5 Medium, 1 Hard. Below 0 is gentler still, above 1 harsher.
const CURVE = {
  easy: { from: -0.5, to: 0.2, boss: 0.32, speed: 0, boost: 1 },
  medium: { from: 0.05, to: 0.62, boss: 0.8, speed: 1, boost: 3 },
  hard: { from: 0.5, to: 1.1, boss: 1.4, speed: 2, boost: 5 },
};

export const rivals = (hero) => [...PLAYABLE.filter((c) => c.id !== hero).map((c) => c.id), BOSS.id];

export function battle(hero, difficulty, stage) {
  const c = CURVE[difficulty], last = STAGES - 2;
  return {
    rival: rivals(hero)[stage],
    boss: stage === STAGES - 1,
    skill: stage > last ? c.boss : c.from + (c.to - c.from) * stage / last,
    boost: Math.round(c.boost * stage / (STAGES - 1)), // extra stone in each of the rival's attacks
    level: c.speed + Math.floor(stage * (1 + c.speed) / 6), // the stack starts faster in later battles
  };
}
