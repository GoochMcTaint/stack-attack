// Earning collectibles: what a player has done so far, and which items that unlocks.
// No graphics or storage here. The client saves the progress object after every change.
import { ITEMS } from './items.js';
import { PICTURES } from './pictures.js';
import { who, BOSS } from './roster.js';
import { rankAfter, METALS, STEP } from './rank.js';

// Everything that can be earned: things to wear, and profile pictures.
export const COLLECTIBLES = [...ITEMS, ...PICTURES.filter((p) => p.unlock)];
// How many the player has, out of how many they know of.
export const collected = (p) => [p.got.length, COLLECTIBLES.filter((k) => !k.secret || p.got.includes(k.id)).length];

const LEVELS = ['easy', 'medium', 'hard'];
const rank = (l) => LEVELS.indexOf(l);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const num = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

// rank: points, see rank.js. wins: "rival|level" -> count. runs: finished stories as "hero|level|flawless". now: wins in a row so far. fast: quickest win in seconds, 0 for none. got: item ids, kept for good
// even if an item's conditions change later.
export function cleanProgress(v) {
  const o = v && typeof v === 'object' ? v : {}, wins = {};
  for (const [k, n] of Object.entries(o.wins || {})) if (rank(k.split('|')[1]) >= 0 && num(n)) wins[k] = num(n);
  const list = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string'))] : []);
  // Battles won before there were ranks count too, as plain two-star wins.
  const before = () => Object.entries(wins).reduce((n, [k, times]) => { for (let i = 0; i < times; i++) n = rankAfter(n, { won: true, level: k.split('|')[1], stars: 2, chain: 1 }, !!wins[`${BOSS.id}|hard`]); return n; }, 0);
  return { rank: Number.isFinite(o.rank) ? num(o.rank) : before(), wins, runs: list(o.runs).filter((r) => rank(r.split('|')[1]) >= 0), tutorial: o.tutorial === true, chain: num(o.chain), combo: num(o.combo), score: num(o.score), streak: num(o.streak), now: num(o.now), powers: num(o.powers), fast: num(o.fast), comeback: o.comeback === true, got: list(o.got).filter((id) => COLLECTIBLES.some((k) => k.id === id)) };
}

// What happened. Best chain, combo and score count from any finished battle, won or lost.
export function battleDone(p, { won, rival, level, stats, seconds = 0, stars = 1 }) {
  p.chain = Math.max(p.chain, stats.bestChain); p.combo = Math.max(p.combo, stats.bestCombo); p.score = Math.max(p.score, stats.score);
  p.powers += stats.used || 0; p.now = won ? p.now + 1 : 0; p.streak = Math.max(p.streak, p.now);
  if (won && seconds >= 1) p.fast = p.fast ? Math.min(p.fast, Math.ceil(seconds)) : Math.ceil(seconds);
  if (won && stats.peril) p.comeback = true;
  if (won && rank(level) >= 0) p.wins[`${rival}|${level}`] = (p.wins[`${rival}|${level}`] || 0) + 1;
  if (rank(level) >= 0) p.rank = rankAfter(p.rank, { won, level, stars, chain: stats.bestChain, boss: rival === BOSS.id }, bossBeaten(p));
}
// Blitz has no winners and runs long, so only what you did in it counts: chains, combos and power-ups.
export function blitzDone(p, stats) { p.chain = Math.max(p.chain, stats.bestChain); p.combo = Math.max(p.combo, stats.bestCombo); p.powers += stats.used; }
export const bossBeaten = (p) => !!p.wins[`${BOSS.id}|hard`];
// Finishing Story on Hard makes Mossgrin playable. Nothing in the game mentions it until then.
export const bossOpen = (p) => p.runs.some((r) => r.split('|')[1] === 'hard');
export function storyDone(p, { hero, level, flawless }) {
  const key = `${hero}|${level}|${flawless ? 'yes' : 'no'}`;
  if (!p.runs.includes(key)) p.runs.push(key);
}

// [how far along, how much is needed]
export function toward(u, p) {
  if (u.type === 'tutorial') return [p.tutorial ? 1 : 0, 1];
  if (u.type === 'beat') {
    let n = 0;
    for (const [k, v] of Object.entries(p.wins)) { const [r, l] = k.split('|'); if ((!u.rival || u.rival === r) && (!u.level || rank(l) >= rank(u.level))) n += v; }
    return [n, u.times || 1];
  }
  if (u.type === 'rank') return [p.rank, METALS.indexOf(u.metal) * 5 * STEP];
  if (u.type === 'fast') return [p.fast && p.fast < u.seconds ? 1 : 0, 1];
  if (u.type === 'comeback') return [p.comeback ? 1 : 0, 1];
  if (u.type === 'story') {
    const fit = p.runs.map((r) => r.split('|')).filter(([h, l, f]) => (!u.hero || u.hero === h) && (!u.level || rank(l) >= rank(u.level)) && (!u.flawless || f === 'yes'));
    return [new Set(fit.map(([h]) => h)).size, u.heroes || 1];
  }
  return [p[u.type], u.n];
}

export function describe(u) {
  const on = !u.level ? '' : u.level === 'hard' ? ' on Hard' : ` on ${cap(u.level)} or harder`;
  switch (u.type) {
    case 'tutorial': return 'Finish the tutorial';
    case 'beat': return `Beat ${u.rival ? who(u.rival).name : u.times > 1 ? `${u.times} enemies` : 'an enemy'}${on}${u.rival && u.times > 1 ? ` ${u.times} times` : ''}`;
    case 'story': return `Finish Story${u.hero ? ` as ${who(u.hero).name}` : ''}${u.heroes > 1 ? ` as ${u.heroes} different characters` : ''}${on}${u.flawless ? ' without losing a battle' : ''}`;
    case 'rank': return `Reach ${u.metal} rank`;
    case 'streak': return `Win ${u.n} battles in a row`;
    case 'powers': return `Use ${u.n} power-ups`;
    case 'fast': return `Win a battle in under ${u.seconds % 60 ? `${u.seconds} seconds` : u.seconds === 60 ? '1 minute' : `${u.seconds / 60} minutes`}`;
    case 'comeback': return 'Win after your stack has touched the top';
    case 'chain': return `Make a ${u.n} chain`;
    case 'combo': return `Clear ${u.n} blocks at once`;
    case 'score': return `Score ${u.n.toLocaleString('en-US')} in one battle`;
  }
  throw new Error(`unknown unlock ${u.type}`);
}

// Marks everything now earned, and returns only what is new.
export function claim(p) {
  const fresh = COLLECTIBLES.filter((k) => { const [have, need] = toward(k.unlock, p); return have >= need && !p.got.includes(k.id); });
  p.got.push(...fresh.map((k) => k.id));
  return fresh;
}
