// One to three stars for the score of a battle you win. They buy nothing: they say how well it went.
const TWO = { easy: 2500, medium: 3500, hard: 5000 }, THREE = { easy: 4500, medium: 6000, hard: 9000 };
// step: how far into a Story or Adventure, 0 to 7. perks: Adventure scores grow faster, so its targets do too.
export function starGoals(level, step = 0, perks = false) {
  const up = (perks ? 1.07 : 1.05) ** step, round = (n) => Math.round(n * up / 100) * 100;
  return [round(TWO[level]), round(THREE[level])];
}
export const starsFor = (goals, score) => 1 + goals.filter((g) => score >= g).length;
