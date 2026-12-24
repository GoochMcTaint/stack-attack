// Adventure: 8 battles, seven random rivals and then the boss, with a perk to choose after every win. One lost
// battle ends the run, unless you can cheat death. Rules only, no graphics.
// A run is a plain object that can be saved and resumed; its offers are saved too, so reloading never rerolls.
import { Rng } from '../core/rng.js';
import { canPlay, isPlayable, PLAYABLE, BOSS } from './roster.js';
import { bossRules } from './campaign.js';
import { starGoals, starsFor } from './stars.js';
import { apply, cleanPerks, offer, LINES } from './perks.js';

export const ROUNDS = 8;

// Rival skill in the first round and the last one before the boss (see SKILL in src/ai/bot.js). It climbs further than
// Story does, because perks make the player stronger along the way.
const CURVE = {
  easy: { from: -0.5, to: 0.1, speed: 0, boost: 1 },
  medium: { from: -0.1, to: 0.48, speed: 1, boost: 3 },
  hard: { from: 0.35, to: 0.85, speed: 2, boost: 5 },
};

export const goals = (run) => starGoals(run.level, run.round, true);

export function newRun(hero, level, seed) {
  const rng = new Rng(seed), rivals = [];
  for (let r = 1; r < ROUNDS; r++) {
    const pool = PLAYABLE.map((c) => c.id).filter((id) => id !== hero && !rivals.slice(-2).includes(id));
    rivals.push(pool[rng.int(pool.length)]);
  }
  return { hero, level, seed: seed | 0, round: 0, score: 0, stars: 0, cheated: false, perks: {}, bond: -1, offer: null, rivals: [...rivals, BOSS.id] };
}

// Saves from older versions (12 rounds, lives, stars to spend) are brought up to date.
export function cleanRun(v) {
  if (!v || !canPlay(v.hero) || !CURVE[v.level] || !Array.isArray(v.rivals) || v.rivals.length < ROUNDS) return null;
  if (!(Number.isInteger(v.round) && v.round >= 0 && v.round < v.rivals.length)) return null;
  const num = (n) => (Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0), perks = cleanPerks(v.perks), other = PLAYABLE.find((c) => c.id !== v.hero).id;
  const run = {
    hero: v.hero, level: v.level, seed: v.seed | 0, round: Math.min(v.round, ROUNDS - 1), score: num(v.score), stars: num(v.earned ?? v.stars), cheated: v.cheated === true,
    perks, bond: perks.bond ? Math.min(3, num(v.bond)) : -1, offer: null, rivals: [...v.rivals.slice(0, ROUNDS - 1).map((id) => (isPlayable(id) ? id : other)), BOSS.id],
  };
  if (Array.isArray(v.offer) && v.offer.length) run.offer = v.offer.every((id) => LINES.some((l) => l.id === id && (perks[id] || 0) < l.tiers.length)) ? v.offer : deal(run);
  return run;
}

export function roundBattle(run) {
  const c = CURVE[run.level], f = Math.min(1, run.round / (ROUNDS - 2)), rival = run.rivals[run.round];
  return {
    rival, skill: c.from + (c.to - c.from) * f, boost: Math.round(c.boost * f),
    level: c.speed + Math.floor(run.round * (1 + c.speed) / (ROUNDS - 2)), mods: apply(run.perks, run.bond),
    ...(rival === BOSS.id && bossRules(run.level)),
  };
}

const deal = (run) => offer(run.perks, new Rng(run.seed ^ Math.imul(run.round, 0x9e3779b1)));

// After a battle. Returns 'perk' (choose one), 'won' (the whole run), 'retry' (death cheated) or 'over'.
export function roundDone(run, won, score) {
  if (!won) { if (!run.perks.death || run.cheated) return 'over'; run.cheated = true; return 'retry'; }
  run.stars += starsFor(goals(run), score); run.score += score; run.round++;
  if (run.round >= ROUNDS) return 'won';
  run.offer = deal(run);
  return 'perk';
}
// color: for Color Bond, the first time.
export function takePerk(run, id, color = 0) {
  if (!run.offer?.includes(id)) return false;
  run.perks[id] = (run.perks[id] || 0) + 1; if (id === 'bond' && run.bond < 0) run.bond = color;
  run.offer = null;
  return true;
}
