// Three lives, the same in every game. A miss costs one; every 50th right
// answer gives one back, if any is lost.

export const LIVES = 3;
export const RIGHT_PER_LIFE = 50;

// Each answer so far: was it right?
export function livesAfter(results: boolean[]): number {
  let lives = LIVES;
  let right = 0;
  for (const ok of results) {
    if (!ok) lives--;
    else if (++right % RIGHT_PER_LIFE === 0) lives = Math.min(LIVES, lives + 1);
  }
  return lives;
}
