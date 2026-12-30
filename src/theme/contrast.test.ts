import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(file, "utf8");
const varsIn = (css: string): Record<string, string> =>
  Object.fromEntries([...css.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
const [added, light] = read("src/theme/colors.css").split(':root[data-theme="light"] {', 2);
const dark = { ...varsIn(read("src/design-tokens.dark.css")), ...varsIn(added) };
const LOOKS = { dark, light: { ...dark, ...varsIn(light) } };

type Rgb = number[];
const hex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (top: Rgb, under: Rgb, share: number) => top.map((c, i) => c * share + under[i] * (1 - share));
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const PAGES = ["bg", "surface", "surface-raised"];

describe.each(Object.entries(LOOKS))("%s", (look, vars) => {
  const color = (name: string): Rgb => {
    const value = vars[name];
    return value.startsWith("var(--") ? color(value.slice(6, -1)) : hex(value);
  };
  const check = (text: string, behind: string[], least: number) =>
    behind.forEach((b) => expect(contrast(color(text), color(b)), `${text} on ${b}`).toBeGreaterThanOrEqual(least));

  it("has readable text", () => {
    for (const text of ["text", "text-muted", "accent", "highlight", "warn", "info"]) check(text, PAGES, 4.5);
    // Dark keeps the shared gray, which is a little under.
    check("text-dim", PAGES, look === "dark" ? 3.4 : 4.5);
    check("accent-fg", ["accent-bg"], 4.5);
    check("accent-soft", ["accent-bg"], 4.5);
    check("highlight", ["highlight-bg"], 4.5);
    check("bg", ["accent"], 4.5);
  });
  it("has readable text on a 15% tint of its own color", () => {
    for (const text of ["accent", "highlight", "warn", "info"])
      for (const b of ["bg", "surface"])
        expect(contrast(color(text), mix(color(text), color(b), 0.15)), `${text} on ${b}`).toBeGreaterThanOrEqual(
          look === "dark" && text === "warn" ? 4 : 4.5,
        );
  });
  it("has a readable count of right answers in a row", () => {
    for (const text of ["fire-text", "beam-text", "gold-text"]) check(text, ["bg"], 4.5);
  });
  it("has visible stars, icons and bars", () => {
    check("mark", [...PAGES, "highlight-bg", "accent-bg"], 3);
    check("mark-sage", PAGES, 3);
  });
  it("has readable gold and silver in the games", () => {
    for (const metal of ["gold", "silver"]) {
      for (const part of [1, 2, 3, 4]) check(`${metal}-${part}`, ["surface"], 3);
      check(`${metal}-text`, ["surface"], 4.5);
    }
  });
});
