// Sizes for press.ts.

const SHRINK = 11; // px in all, so wide and narrow things shrink alike
const SMALLEST = 0.88;

export const shrinkTo = (width: number): number => Math.max(SMALLEST, 1 - SHRINK / width);

// Across a circle around (x, y) that just covers the box.
export const dropSize = (x: number, y: number, width: number, height: number): number =>
  2 * Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
