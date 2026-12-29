// Tap-and-slide over the HSK levels: the first level touched decides whether
// the slide turns levels on or off; levels already that way stay as they are.

export const paintLevels = (levels: number[], level: number, on: boolean): number[] =>
  levels.includes(level) === on
    ? levels
    : on
      ? [...levels, level].sort((a, b) => a - b)
      : levels.filter((l) => l !== level);
