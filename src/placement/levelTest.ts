// The test that finds the HSK level to start at. It goes level by level: six right of eight passes
// one and goes up, a third miss goes down. It ends where a passed level meets one that isn't.

export const TOP = 7; // HSK 7-9 are one level
const FIRST = 3;
const RIGHT = 6;
const MISSES = 3;
export const PER_LEVEL = RIGHT + MISSES - 1;

export type LevelStep = { level: number; nth: number } | { start: number };

// The next question, as the nth of a level, or the level to start at. lowest: where the learner is now.
export function levelStep(answers: boolean[], lowest = 1): LevelStep {
  const passed = new Map<number, boolean>();
  let level = Math.max(FIRST, lowest);
  let right = 0;
  let missed = 0;
  for (const answer of answers) {
    if (answer) right++;
    else missed++;
    if (right < RIGHT && missed < MISSES) continue;
    const pass = right === RIGHT;
    passed.set(level, pass);
    const next = level + (pass ? 1 : -1);
    if (next < lowest || next > TOP || passed.has(next)) return { start: Math.min(TOP, pass ? next : level) };
    level = next;
    right = missed = 0;
  }
  return { level, nth: right + missed };
}
