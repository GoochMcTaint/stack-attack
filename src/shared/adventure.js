// Adventure: 12 battles against random rivals, with a perk to choose after every win. Rules only, no graphics.
// A run is a plain object that can be saved and resumed; its offers are saved too, so reloading never rerolls.
import { Rng } from '../core/rng.js';
import { isPlayable, PLAYABLE, BOSS } from './roster.js';
import { apply, cleanPerks, offer, LINES } from './perks.js';

export const ROUNDS = 12;
export const LIVES = 3; // battles you can lose before the run ends
export const BOSS_FROM = 9; // the stone idol may turn up from this round on

// Rival skill in the first and last round (see SKILL in src/ai/bot.js). It climbs further than Story does,
// because perks make the player stronger along the way.
const CURVE = {
  easy: { from: -0.5, to: 0.5, speed: 0, boost: 1 },
  medium: { from: 0, to: 0.9, speed: 1, boost: 3 },
  hard: { from: 0.45, to: 1.2, speed: 2, boost: 5 },
};

export function newRun(hero, level, seed) {
  const rng = new Rng(seed), rivals = [];
  for (let r = 1; r <= ROUNDS; r++) {
    const pool = [...PLAYABLE.map((c) => c.id), ...(r >= BOSS_FROM && !rivals.includes(BOSS.id) ? [BOSS.id] : [])].filter((id) => id !== hero && !rivals.slice(-2).includes(id));
    rivals.push(pool[rng.int(pool.length)]);
  }
  return { hero, level, seed: seed | 0, round: 0, lives: LIVES, score: 0, perks: {}, offer: null, rivals };
}

export function cleanRun(v) {
  if (!v || !isPlayable(v.hero) || !CURVE[v.level] || !Array.isArray(v.rivals) || v.rivals.length !== ROUNDS) return null;
  if (!v.rivals.every((id) => id === BOSS.id || isPlayable(id)) || !(Number.isInteger(v.round) && v.round >= 0 && v.round < ROUNDS) || !(v.lives >= 1 && v.lives <= LIVES)) return null;
  const list = Array.isArray(v.offer) && v.offer.length && v.offer.every((id) => LINES.some((l) => l.id === id)) ? v.offer : null;
  return { hero: v.hero, level: v.level, seed: v.seed | 0, round: v.round, lives: v.lives, score: Math.max(0, Math.floor(v.score) || 0), perks: cleanPerks(v.perks), offer: list, rivals: v.rivals };
}

export function roundBattle(run) {
  const c = CURVE[run.level], f = run.round / (ROUNDS - 1), rival = run.rivals[run.round];
  return {
    rival, boss: rival === BOSS.id, skill: c.from + (c.to - c.from) * f, boost: Math.round(c.boost * f),
    level: c.speed + Math.floor(run.round * (1 + c.speed) / 10), mods: apply(run.perks),
  };
}

// After a battle. Returns 'perk' (choose one), 'won' (the whole run), 'retry' or 'over'.
export function roundDone(run, won, score) {
  if (!won) return --run.lives > 0 ? 'retry' : 'over';
  run.score += score; run.round++;
  if (run.round >= ROUNDS) return 'won';
  run.offer = offer(run.perks, new Rng(run.seed ^ Math.imul(run.round, 0x9e3779b1)));
  return 'perk';
}
export function takePerk(run, id) {
  if (!run.offer?.includes(id)) return false;
  run.perks[id] = (run.perks[id] || 0) + 1; run.offer = null;
  return true;
}
