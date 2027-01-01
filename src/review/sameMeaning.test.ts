// On the real words.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { Progress, Vocab } from "../data/types.ts";
import { alsoRight } from "./sameMeaning.ts";
import { markLearned } from "./sm2.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
const vocab: Vocab[] = read("vocab");
const meanings = read("word-meanings");
const word = (w: string) => vocab.find((v) => v.simplified === w)!;
const met = (...words: string[]): Progress =>
  Object.fromEntries(words.map((w) => [word(w).id, markLearned(null, word(w).id)]));
const others = (w: string, progress: Progress) => alsoRight(word(w), vocab, progress, meanings).map((v) => v.simplified);

it("names a word with the same main meaning, both ways", () => {
  const progress = met("一起", "一块儿");
  expect(others("一起", progress)).toEqual(["一块儿"]);
  expect(others("一块儿", progress)).toEqual(["一起"]);
});

it("leaves out a word not met yet, and one that means something else", () => {
  expect(others("一起", met("一起", "常常"))).toEqual([]);
});
