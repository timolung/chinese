import { expect, it } from "vitest";
import { KINDS, lookOf, TIERS } from "./route.ts";

const looks = Array.from({ length: 600 }, (_, i) => lookOf(`lesson:w${i},w${i + 1}`, i));

it("the kind of town changes after every ten lessons, and starts again after the last", () => {
  expect(looks.slice(0, 10).every((l) => l.kind === KINDS[0])).toBe(true);
  expect(looks[10].kind).toBe(KINDS[1]);
  expect(new Set(looks.slice(0, 60).map((l) => l.kind)).size).toBe(KINDS.length);
  expect(looks[60].kind).toBe(KINDS[0]);
});

it("two towns in a row never have the same road", () => {
  for (let i = 1; i < looks.length; i++) expect(looks[i].layout).not.toBe(looks[i - 1].layout);
});

it("a lesson keeps its buildings, one of each tier in order, and every one is used", () => {
  expect(lookOf("lesson:w3,w4", 3)).toEqual(looks[3]);
  TIERS.forEach((tier, i) =>
    expect(new Set(looks.map((l) => l.buildings[i]))).toEqual(new Set(tier)),
  );
  expect(new Set(looks.slice(0, 10).map((l) => l.buildings.join())).size).toBeGreaterThan(5);
});
