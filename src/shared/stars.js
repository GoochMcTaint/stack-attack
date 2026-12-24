// One to three stars for the score of a battle you win. They buy nothing: they say how well it went.
const TWO = { easy: 4500, medium: 8000, hard: 12000 }, THREE = { easy: 10000, medium: 20000, hard: 30000 };
// step: how far into a Story or Adventure, 0 to 7. perks: Adventure scores grow faster, so its targets do too.
export function starGoals(level, step = 0, perks = false) {
  const up = (perks ? 1.15 : 1.06) ** step, round = (n) => Math.round(n * up / 500) * 500;
  return [round(TWO[level]), round(THREE[level])];
}
export const starsFor = (goals, score) => 1 + goals.filter((g) => score >= g).length;
