// The panda's colors, the same in both looks, and the shapes of its shades.

// The white line around the ears shows on dark, the black one around the head
// on light.
export const INK = "#1a1613";
export const FUR = "#fbf7ef";
export const PINK = "#f0a49a";
export const TONGUE = "#e8705f";

// The left ear and the left lens as the same four curves, so that one can turn
// into the other. The right one is its mirror image.
const EAR = [17, 7, 21.7, 7, 25.5, 11, 25.5, 16, 25.5, 21, 21.7, 25, 17, 25, 12.3, 25, 8.5, 21, 8.5, 16, 8.5, 11, 12.3, 7, 17, 7];
const LENS = [20.2, 23, 25.2, 23, 29.2, 27, 29.2, 32, 29.2, 37, 25.2, 41, 20.2, 41, 15.2, 41, 11.2, 37, 11.2, 32, 11.2, 27, 15.2, 23, 20.2, 23];

const between = (from: number[], to: number[], p: number) => from.map((v, i) => v + (to[i] - v) * p);

// `drop`: 0 = an ear, 1 = a lens.
export function shadePath(drop: number, mirror: boolean): string {
  const n = between(EAR, LENS, drop).map((v, i) => (i % 2 === 0 && mirror ? 64 - v : v).toFixed(2));
  return `M${n[0]} ${n[1]}C${n.slice(2).join(" ")}Z`;
}

// The bridge and the arms are the head's own outline, between the ears (and a bit
// under them) and just outside, so that the ears take it along. `up`: how much
// higher than the ears it still is, as they move further when the head tips.
const OUTLINE = [23.4, 14.1, 32, 10.9, 40.6, 14.1, 12, 23.5, 10.9, 25.6];
const FRAME = [28.6, 30.2, 32, 27, 35.4, 30.2, 11.6, 30.2, 9.9, 29.8];

export function framePath(drop: number, up: number): string {
  const n = between(OUTLINE, FRAME, drop).map((v, i) => (i % 2 ? v - up * (1 - drop) : v));
  const [x1, y1, x2, y2, x3, y3, ax, ay, bx, by] = n.map((v) => +v.toFixed(2));
  return `M${x1} ${y1}Q${x2} ${y2} ${x3} ${y3}M${ax} ${ay}L${bx} ${by}M${64 - ax} ${ay}L${64 - bx} ${by}`;
}
