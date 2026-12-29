// Tap-and-slide over the HSK levels.

export const paintLevels = (levels: number[], level: number, on: boolean): number[] =>
  levels.includes(level) === on
    ? levels
    : on
      ? [...levels, level].sort((a, b) => a - b)
      : levels.filter((l) => l !== level);

// One slide, from the level first touched to the one under the finger now,
// in either direction. The first level touched sets `on`; every level from
// there to the finger is `on`. A level the finger has passed and come back
// from is the other way, whatever it was before. Levels not yet reached keep
// what they had. lo, hi: the furthest the finger has been each way. Back on
// the first level after leaving it, nothing is covered: the whole slide is
// undone, that level too, so even 1 and 7 can be.
export function slideLevels(
  before: number[],
  slide: { on: boolean; from: number; to: number; lo: number; hi: number },
): number[] {
  const { on, from, to, lo, hi } = slide;
  const [a, b] = from === to && lo < hi ? [0, -1] : from <= to ? [from, to] : [to, from];
  let out = before;
  for (let l = lo; l <= hi; l++) out = paintLevels(out, l, l >= a && l <= b ? on : !on);
  return out;
}
