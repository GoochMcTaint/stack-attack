import { PLAYABLE, BOSS } from './roster.js';

export const STAGES = PLAYABLE.length; // seven rivals and the boss

// Bot skill per campaign: first battle and last rival. See SKILL in src/ai/bot.js:
// 0 is the Easy CPU, 0.5 Medium, 1 Hard. Below 0 is gentler still, above 1 harsher.
const CURVE = {
  easy: { from: -0.5, to: 0.2, speed: 0, boost: 1 },
  medium: { from: 0.05, to: 0.62, speed: 1, boost: 3 },
  hard: { from: 0.5, to: 1.1, speed: 2, boost: 5 },
};

// Mossgrin closes Story and Adventure alike, a clear step above everyone before him. On Easy he is exactly the Medium
// CPU, on Medium the Hard CPU. On Hard he is faster than either, hits harder, and can petrify your blocks.
const BOSS_RULES = {
  easy: { skill: 0.5, level: 1, boost: 0 },
  medium: { skill: 1, level: 2, boost: 0 },
  hard: { skill: 1.22, level: 4, boost: 5, petrify: true },
};
export const bossRules = (level) => ({ boss: true, ...BOSS_RULES[level] });

export const rivals = (hero) => [...PLAYABLE.filter((c) => c.id !== hero).map((c) => c.id).slice(0, STAGES - 1), BOSS.id];

export function battle(hero, difficulty, stage) {
  const c = CURVE[difficulty], last = STAGES - 2;
  return {
    rival: rivals(hero)[stage],
    skill: c.from + (c.to - c.from) * stage / last,
    boost: Math.round(c.boost * stage / (STAGES - 1)), // extra stone in each of the rival's attacks
    level: c.speed + Math.floor(stage * (1 + c.speed) / 6), // the stack starts faster in later battles
    ...(stage === STAGES - 1 && bossRules(difficulty)),
  };
}
