import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

// A color written into a component doesn't follow the look. What is behind a
// video or dims the page behind a popup is black in both.
const OWN = /#[0-9a-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(|-(white|(sage|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|pink|rose|slate|gray|zinc|neutral|stone)-\d+)\b|\b(text|border|fill|stroke)-black\b/gi;

it("no component has a color of its own", () => {
  const found = globSync("src/**/*.tsx").flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(OWN)].map((m) => `${file}: ${m[0]}`),
  );
  expect(found).toEqual([]);
});
