// On the real vocabulary, meanings and sentences.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { startRun } from "../lesson/engine.ts";
import { markLearned } from "../review/sm2.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { seeded } from "../sentence-practice/rng.ts";
import type { Sentence } from "../sentences/types.ts";
import { taughtMeanings } from "../word-card/taughtMeanings.ts";
import { backKey, wordBack } from "./lessonBack.ts";
import { meaningQuestion } from "./lessonMeaning.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
const vocab: Vocab[] = read("vocab");
const meanings = read("word-meanings");
const FILES = ["sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted", "sentences-first", "sentences-more"];
const sentences: Sentence[] = FILES.flatMap((f) => read(f).sentences);
const progress: Record<string, ProgressRow> = {};
for (const v of vocab) if (v.hsk_level <= 2) progress[v.id] = markLearned(null, v.id);

const ctx = (level: number): BuildCtx => ({
  corpus: { byWord: new Map(), byId: new Map(sentences.map((s) => [s.id, s])) },
  vocab,
  vocabById: new Map(vocab.map((v) => [v.id, v])),
  vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
  progress,
  rng: seeded(1),
  meanings: (w) => taughtMeanings(meanings[w], level),
});
const run = startRun([vocab.find((v) => v.hsk_level === 3)!.id]);

function allBack(level: number) {
  const shown = new Set<string>();
  const all = [];
  for (let back; (back = wordBack(ctx(level), run, shown)); shown.add(backKey(back.word.simplified, back.meaning))) all.push(back);
  return all;
}

describe("a word that comes back", () => {
  it("has a meaning of a level above its own that was reached, with a sentence", () => {
    expect(allBack(1)).toEqual([]);
    const back = allBack(2);
    expect(back.map((b) => b.word.simplified)).toContain("花");
    expect(back.every((b) => b.level === 2 && b.word.hsk_level === 1 && b.sentence.tok.includes(b.word.simplified))).toBe(true);
    expect(allBack(3).length).toBeGreaterThan(back.length);
  });

  it("isn't one of the lesson's words", () => {
    const flower = vocab.find((v) => v.simplified === "花")!;
    const shown = new Set<string>();
    for (let back; (back = wordBack(ctx(2), startRun([flower.id]), shown)); shown.add(backKey(back.word.simplified, back.meaning)))
      expect(back.word.simplified).not.toBe("花");
  });

  it("can be asked about afterwards", () => {
    const pool = vocab.filter((v) => v.hsk_level <= 2);
    const data = { readings: {}, rare: {}, sets: [], meanings } as never;
    const none = allBack(2).filter(
      ({ word, meaning, sentence }) =>
        !meaningQuestion(ctx(2), pool, data, word, seeded(1), { meaning, shown: sentence.id })?.choices.includes(meaning),
    );
    expect(none.map((b) => b.word.simplified)).toEqual([]);
  });
});
