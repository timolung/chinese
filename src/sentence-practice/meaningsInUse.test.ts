import { expect, it } from "vitest";
import type { Sentence } from "../sentences/types.ts";
import { ofOneMeaning } from "./meaningsInUse.ts";
import { seeded } from "./rng.ts";

const ranked = (id: string, unknown = 0) => ({ sentence: { id } as Sentence, unknown });
const flower = { en: ["flower"], hsk: 1, s: ["f1"] };
const spend = { en: ["to spend"], hsk: 2, s: ["s1", "s2"] };
const all = [ranked("f1"), ranked("f2"), ranked("s1"), ranked("s2")];

it("uses a second meaning one time in three, and says nothing of sentences not sorted yet", () => {
  const rng = seeded(5);
  const picks = Array.from({ length: 600 }, () => ofOneMeaning(all, [flower, spend], rng).map((r) => r.sentence.id).join());
  expect(new Set(picks)).toEqual(new Set(["f1,f2", "s1,s2"]));
  expect(picks.filter((p) => p === "s1,s2").length / 600).toBeCloseTo(1 / 3, 1);
});

it("leaves the choice open without a sentence of a second meaning that isn't much harder", () => {
  expect(ofOneMeaning(all, [flower], seeded(1))).toBe(all);
  const hard = [ranked("f1"), ranked("s1", 3)];
  expect(ofOneMeaning(hard, [flower, spend], seeded(1))).toBe(hard);
});
