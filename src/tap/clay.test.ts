import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const CLAY = /bg-highlight-bg|bg-\[var\(--(?:highlight|stop)\)\]/g;

it("a tile on a clay background has a clay drop", () => {
  const css = readFileSync("src/index.css", "utf8");
  const rules = [...css.matchAll(/([^{}]+)\{[^{}]*--drop: var\(--drop-(?:clay|stop)\)/g)].map((m) => m[1]).join();
  const tiles = globSync("src/**/*.tsx").map((f) => readFileSync(f, "utf8")).filter((t) => t.includes('data-tap="drop"'));
  const used = new Set(tiles.flatMap((t) => t.match(CLAY) ?? []));
  expect(used).toContain("bg-[var(--stop)]");
  expect([...used].filter((c) => !rules.includes(c))).toEqual([]);
});
