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
const LENS = [20, 26, 28, 26, 31, 26, 31, 29, 30, 35.5, 26, 38.5, 20, 38.5, 14, 38.5, 10, 35.5, 9, 29, 9, 26, 12, 26, 20, 26];

// `drop`: 0 = an ear, 1 = a lens.
export function shadePath(drop: number, mirror: boolean): string {
  const n = EAR.map((ear, i) => {
    const v = ear + (LENS[i] - ear) * drop;
    return (i % 2 === 0 && mirror ? 64 - v : v).toFixed(2);
  });
  return `M${n[0]} ${n[1]}C${n.slice(2).join(" ")}Z`;
}
