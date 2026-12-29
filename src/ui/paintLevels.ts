// Tap-and-slide over the HSK levels.

export const paintLevels = (levels: number[], level: number, on: boolean): number[] =>
  levels.includes(level) === on
    ? levels
    : on
      ? [...levels, level].sort((a, b) => a - b)
      : levels.filter((l) => l !== level);

// One slide. The first level touched sets `on`, and the first move away from
// it sets the slide's direction (dir: 1 right, -1 left, 0 not moved yet: a
// tap). Every level from the first to the finger, in that direction, is `on`.
// Every other level the finger has been over is the other way, whatever it
// was before: sliding back undoes, past the first level too, so a slide from
// 1 or 7 can be undone. Levels not reached keep what they had. lo, hi: the
// furthest the finger has been each way.
export function slideLevels(
  before: number[],
  slide: { on: boolean; from: number; to: number; dir: number; lo: number; hi: number },
): number[] {
  const { on, from, to, dir, lo, hi } = slide;
  const ahead = (l: number) =>
    dir === 0 ? l === from : (to - from) * dir > 0 && (l - from) * dir >= 0 && (to - l) * dir >= 0;
  let out = before;
  for (let l = lo; l <= hi; l++) out = paintLevels(out, l, ahead(l) ? on : !on);
  return out;
}
