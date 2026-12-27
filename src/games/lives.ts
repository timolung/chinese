// Three lives, the same in every game. A miss costs one. So many right answers,
// which is up to each game, give one back, if any is lost.

export const LIVES = 3;

// Each answer so far: was it right?
export function livesAfter(results: boolean[], rightPerLife: number): number {
  let lives = LIVES;
  let right = 0;
  for (const ok of results) {
    if (!ok) lives--;
    else if (++right % rightPerLife === 0) lives = Math.min(LIVES, lives + 1);
  }
  return lives;
}
