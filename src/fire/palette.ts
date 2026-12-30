// The colors of the fire, from theme/colors.css.

export type Rgb = [number, number, number];
export type Palette = { sage: Rgb; fire: Rgb[]; beam: Rgb[]; star: Rgb[] };

// The build shortens #ffffff to #fff.
function parse(value: string): Rgb {
  const hex = value.trim().replace(/^#(.)(.)(.)$/, "#$1$1$2$2$3$3");
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;
}

export function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const six = (name: string) => [1, 2, 3, 4, 5, 6].map((i) => parse(style.getPropertyValue(`--${name}-${i}`)));
  return { sage: parse(style.getPropertyValue("--accent")), fire: six("fire"), beam: six("beam"), star: six("star") };
}

export const mixAll = (a: Rgb[], b: Rgb[], k: number): Rgb[] =>
  k <= 0 ? a : a.map((c, i) => c.map((v, j) => v + (b[i][j] - v) * k) as Rgb);

export const css = (c: Rgb, alpha = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join()},${alpha})`;
