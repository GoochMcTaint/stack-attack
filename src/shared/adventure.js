// Adventure: 8 battles against random rivals, with a perk to choose after every win. Rules only, no graphics.
// A run is a plain object that can be saved and resumed; its offers are saved too, so reloading never rerolls.
import { Rng } from '../core/rng.js';
import { isPlayable, PLAYABLE, BOSS } from './roster.js';
import { apply, cleanPerks, offer, LINES } from './perks.js';

export const ROUNDS = 8;
// Score earns stars, 1 to 3 for each win, and stars buy everything: new choices, a second perk, and another try after
// a loss. Each try costs one more than the last. A loss you cannot pay for ends the run.
export const START_STARS = 2, REROLL = 1, SECOND = 3, RETRY = 2;
export const BOSS_FROM = 6; // the stone idol may turn up from this round on

// Rival skill in the first and last round (see SKILL in src/ai/bot.js). It climbs further than Story does,
// because perks make the player stronger along the way.
const CURVE = {
  easy: { from: -0.5, to: 0.35, speed: 0, boost: 1 },
  medium: { from: 0, to: 0.75, speed: 1, boost: 3 },
  hard: { from: 0.45, to: 1.05, speed: 2, boost: 5 },
};

// Points for the second and third star, in the first round and how much more each later round asks.
const GOALS = { easy: [4500, 10000, 1.15], medium: [8000, 20000, 1.15], hard: [12000, 30000, 1.15] };
export function goals(run) {
  const [two, three, more] = GOALS[run.level], up = more ** run.round, round = (n) => Math.round(n * up / 500) * 500;
  return [round(two), round(three)];
}
export const starsFor = (run, score) => 1 + goals(run).filter((g) => score >= g).length;
export const retryCost = (run) => RETRY + run.tries;

export function newRun(hero, level, seed) {
  const rng = new Rng(seed), rivals = [];
  for (let r = 1; r <= ROUNDS; r++) {
    const pool = [...PLAYABLE.map((c) => c.id), ...(r >= BOSS_FROM && !rivals.includes(BOSS.id) ? [BOSS.id] : [])].filter((id) => id !== hero && !rivals.slice(-2).includes(id));
    rivals.push(pool[rng.int(pool.length)]);
  }
  return { hero, level, seed: seed | 0, round: 0, score: 0, stars: START_STARS, earned: 0, tries: 0, down: false, perks: {}, bond: -1, offer: null, picks: 1, rolls: 0, rivals };
}

// Saves from before stars (they had lives, and up to 12 rounds) are brought up to date.
export function cleanRun(v) {
  if (!v || !isPlayable(v.hero) || !CURVE[v.level] || !Array.isArray(v.rivals) || v.rivals.length < ROUNDS) return null;
  if (!v.rivals.every((id) => id === BOSS.id || isPlayable(id)) || !(Number.isInteger(v.round) && v.round >= 0 && v.round < v.rivals.length)) return null;
  const num = (n, or = 0) => (Number.isFinite(n) && n >= 0 ? Math.floor(n) : or), perks = cleanPerks(v.perks);
  const run = {
    hero: v.hero, level: v.level, seed: v.seed | 0, round: Math.min(v.round, ROUNDS - 1), score: num(v.score), stars: num(v.stars, START_STARS + num(v.lives)), earned: num(v.earned), tries: num(v.tries), down: v.down === true,
    perks, bond: perks.bond ? Math.min(3, num(v.bond)) : -1, offer: null, picks: v.picks === 2 ? 2 : 1, rolls: num(v.rolls), rivals: v.rivals.slice(0, ROUNDS),
    ...(v.took && v.offer?.length && { took: true }),
  };
  if (Array.isArray(v.offer) && v.offer.length) run.offer = v.offer.every((id) => LINES.some((l) => l.id === id && (perks[id] || 0) < l.tiers.length)) ? v.offer : deal(run);
  return run;
}

export function roundBattle(run) {
  const c = CURVE[run.level], f = run.round / (ROUNDS - 1), rival = run.rivals[run.round];
  return {
    rival, boss: rival === BOSS.id, skill: c.from + (c.to - c.from) * f, boost: Math.round(c.boost * f),
    level: c.speed + Math.floor(run.round * (1 + c.speed) / (ROUNDS - 2)), mods: apply(run.perks, run.bond),
  };
}

const deal = (run, skip) => offer(run.perks, new Rng(run.seed ^ Math.imul(run.round * 64 + run.rolls + 1, 0x9e3779b1)), skip);

// After a battle. Returns 'perk' (choose one), 'won' (the whole run), 'retry' (pay to go on) or 'over'.
export function roundDone(run, won, score) {
  if (!won) { run.down = true; return run.stars >= retryCost(run) ? 'retry' : 'over'; }
  const got = starsFor(run, score);
  run.score += score; run.stars += got; run.earned += got; run.round++;
  if (run.round >= ROUNDS) return 'won';
  run.picks = 1; run.rolls = 0; run.offer = deal(run);
  return 'perk';
}
const pay = (run, n) => run.stars >= n && ((run.stars -= n), true);
export function retry(run) {
  if (!run.down || !pay(run, retryCost(run))) return false;
  run.tries++; run.down = false;
  return true;
}
export function reroll(run) {
  if (!run.offer || !pay(run, REROLL)) return false;
  run.rolls++; run.offer = deal(run, run.offer);
  return true;
}
// A second perk this round, once.
export const canSecond = (run) => !!run.offer && run.picks === 1 && run.offer.length > 1 && !run.took;
export function second(run) {
  if (!canSecond(run) || !pay(run, SECOND)) return false;
  run.picks = 2;
  return true;
}
// color: for Color Bond, the first time.
export function takePerk(run, id, color = 0) {
  if (!run.offer?.includes(id)) return false;
  run.perks[id] = (run.perks[id] || 0) + 1; if (id === 'bond' && run.bond < 0) run.bond = color;
  run.offer = run.picks > 1 ? run.offer.filter((k) => k !== id) : null; run.picks = 1;
  if (run.offer) run.took = true; else delete run.took; // the second one is still to come
  return true;
}
