// Three lives, the same in every game. A miss costs one. So many right answers,
// which is up to each game, give one back, if any is lost, and in some games win
// time. The question that would is the one chance at it: missed, the next is so
// many right answers further.

export const LIVES = 3;

// Right answers for each.
export type Prizes = { perLife: number; perBonus?: number };

// Each answer so far: was it right?
export function tally(results: boolean[], { perLife, perBonus = Infinity }: Prizes): { lives: number; bonuses: number } {
  let lives = LIVES;
  let bonuses = 0;
  let right = 0;
  let missed = 0; // the right answer that wins nothing any more
  for (const ok of results) {
    const nth = right + 1;
    const bonus = nth % perBonus === 0;
    const life = nth % perLife === 0 && lives < LIVES;
    if (ok) {
      right = nth;
      if (nth === missed) continue;
      if (bonus) bonuses++;
      if (life) lives++;
    } else {
      if (bonus || life) missed = nth;
      lives--;
    }
  }
  return { lives, bonuses };
}
