import { expect, it } from "vitest";
import basics from "../../data/grammar-basics.json";
import notes from "../../data/grammar-notes.json";
import tagged from "../../data/grammar-points.json";
import vocab from "../../data/vocab.json";
import type { GrammarEntry } from "./useGrammarPoints.ts";
import { grammarOf } from "./pointsOf.ts";

const points: GrammarEntry[] = [...tagged, ...notes].map((p) => ({ ...p, ...basics.find((b) => b.id === p.id) }));
const ids = (word: string) => grammarOf(word, points).map((p) => p.id);

it("every point has a note, and only words the app has", () => {
  expect(points.filter((p) => !p.note).map((p) => p.id)).toEqual([]);
  const known = new Set(vocab.map((v) => v.simplified));
  expect(basics.flatMap((b) => ("words" in b ? b.words! : [])).filter((w) => !known.has(w))).toEqual([]);
});

it("finds the points a word is in, the lowest level first", () => {
  expect(ids("才")).toEqual(["2-20", "3-14", "3-70", "5-48", "6-12", "7-40"]);
  expect(ids("什么").slice(0, 2)).toEqual(["1-04", "3-07"]);
  expect(ids("苹果")).toEqual([]);
});

it("leaves out words that only describe a point", () => {
  for (const word of ["提问", "范围", "原因", "频率"]) expect(ids(word), word).toEqual([]);
});
