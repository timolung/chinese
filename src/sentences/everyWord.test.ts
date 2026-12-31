// Every word needs sentences, or its lesson has only the flashcard.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { Vocab } from "../data/types.ts";
import { fitsType } from "../sentence-practice/pickSentence.ts";
import { DOTTED, inText } from "./inText.ts";
import type { Sentence } from "./types.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
const vocab: Vocab[] = read("vocab");
const sentences: Sentence[] = [
  "sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted", "sentences-first", "sentences-more",
].flatMap((f) => read(f).sentences);

// Only ever used inside other words now (残疾, 宇宙, 銮).
const NEVER_ALONE = ["残", "鑾", "宙"];

it("every word can be filled in and translated", () => {
  const byWord = new Map<string, Sentence[]>();
  for (const s of sentences)
    for (const t of new Set(s.tok)) byWord.set(t, [...(byWord.get(t) ?? []), s]);
  const without = vocab.filter((v) => {
    const own = byWord.get(inText(v.simplified)) ?? [];
    return !own.some((s) => fitsType(s, "fill", v.hsk_level)) || !own.some((s) => fitsType(s, "read", v.hsk_level));
  });
  expect(without.map((v) => v.simplified).sort()).toEqual([...NEVER_ALONE].sort());
});

it("up to HSK 6 every word has two, so a lesson doesn't repeat one all the way", () => {
  const count = new Map<string, number>();
  for (const s of sentences) for (const t of new Set(s.tok)) count.set(t, (count.get(t) ?? 0) + 1);
  const few = vocab.filter((v) => v.hsk_level <= 6 && (count.get(inText(v.simplified)) ?? 0) < 2);
  expect(few.map((v) => v.simplified)).toEqual([]);
});

it("each is cut into the words of its own text, and has one id", () => {
  for (const s of sentences) expect(s.tok.join(""), s.id).toBe(s.zh.replace(/[^\p{Script=Han}]/gu, ""));
  expect(new Set(sentences.map((s) => s.id)).size).toBe(sentences.length);
});

it("the words with dots are the ones listed", () => {
  expect(vocab.map((v) => v.simplified).filter((w) => w.includes("…")).sort()).toEqual([...DOTTED].sort());
});
