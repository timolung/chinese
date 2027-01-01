// Sizes for press.ts.

const SHRINK = 11; // px in all, so wide and narrow things shrink alike
const SMALLEST = 0.88;

export const shrinkTo = (width: number): number => Math.max(SMALLEST, 1 - SHRINK / width);

// Across a circle around (x, y) that just covers the box.
export const dropSize = (x: number, y: number, width: number, height: number): number =>
  2 * Math.hypot(Math.max(x, width - x), Math.max(y, height - y));

export type Box = { x: number; y: number; width: number; height: number };

// As an SVG path: a circle or a pill, or with smaller corners.
export function roundPath({ x, y, width, height }: Box, corner = Infinity): string {
  const r = Math.min(width / 2, height / 2, corner);
  const arc = `a${r} ${r} 0 0 1`;
  const [w, h] = [width - 2 * r, height - 2 * r];
  return `M${x + r} ${y}h${w}${arc} ${r} ${r}v${h}${arc} ${-r} ${r}h${-w}${arc} ${-r} ${-r}v${-h}${arc} ${r} ${-r}Z`;
}

// Four points, in a box of twice the size.
export function starPath(size: number): string {
  const [near, far, end] = [size * 0.86, size * 1.14, size * 2];
  return `M${size} 0Q${far} ${near} ${end} ${size}Q${far} ${far} ${size} ${end}Q${near} ${far} 0 ${size}Q${near} ${near} ${size} 0Z`;
}
