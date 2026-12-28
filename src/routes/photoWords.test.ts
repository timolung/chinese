import { expect, it } from "vitest";
import type { Vocab } from "../data/types.ts";
import { packResults, unpackResults } from "../lesson/lessonResults.ts";
import { photoCoverage, photoDictionary, PHOTO_LIMIT } from "./photoWords.ts";

it("matches the longest available word, leaves out unknowns and deduplicates repeats", () => {
  const vocab = ["小", "小学", "生"].map((simplified) => ({ simplified }) as Vocab);
  expect(photoDictionary(vocab)("小学生，小学。ABC猫")).toEqual(vocab.slice(1));
  expect(photoCoverage("小学，小猫。", new Set(["小"]))?.pct).toBe(50);
  expect(photoCoverage("ABC", new Set())).toBeNull();
});

it("round trips a full photo lesson through the existing result counters", () => {
  const words = Array.from({ length: PHOTO_LIMIT }, (_, i) => ({ id: String(i), misses: 9, aside: true }));
  const result = { words, exercises: 140, award: null };
  expect(unpackResults(packResults(result), words.map((w) => w.id))).toEqual(result);
});
