// On the real vocabulary and sentences.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { markLearned } from "../review/sm2.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { seeded } from "../sentence-practice/rng.ts";
import type { Item } from "../sentence-practice/types.ts";
import type { Sentence } from "../sentences/types.ts";
import { grade, STAGES, startRun, type Run, type Stage } from "../lesson/engine.ts";
import { hasOtherFill, isChineseFirst, lessonItem, stageItem } from "./lessonItem.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}`, "utf8"));
const rawVocab = read("vocab.json");
const vocab: Vocab[] = Array.isArray(rawVocab) ? rawVocab : rawVocab.vocab;
const rawCorpus = read("sentence-corpus.json");
const sentences: Sentence[] = Array.isArray(rawCorpus) ? rawCorpus : rawCorpus.sentences;
const byWord = new Map<string, Sentence[]>();
for (const s of sentences)
  for (const t of new Set(s.tok)) byWord.set(t, [...(byWord.get(t) ?? []), s]);
const progress: Record<string, ProgressRow> = {};
for (const v of vocab.slice(0, 620)) progress[v.id] = markLearned(null, v.id);
const ctx: BuildCtx = {
  corpus: { byWord, byId: new Map(sentences.map((s) => [s.id, s])) },
  vocab,
  vocabById: new Map(vocab.map((v) => [v.id, v])),
  vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
  progress,
  rng: seeded(7),
};
const TYPES = ["fill", "order", "translate"] as const;

function playWord(id: string, seen: string[]): string[] {
  const used: string[] = [];
  for (const type of TYPES) {
    const item = lessonItem(ctx, { id, used, seen }, type);
    if (item) used.push(item.sentenceId);
  }
  return used;
}

describe("a lesson word's sentence", () => {
  it("is the one just missed, whichever exercise comes next", () => {
    const v = vocab.find((x) => (byWord.get(x.simplified) ?? []).length > 10)!;
    const { sentenceId } = lessonItem(ctx, { id: v.id, used: [] }, "order")!;
    const word = { id: v.id, used: [sentenceId], retry: sentenceId };
    expect(lessonItem(ctx, word, "fill")!.sentenceId).toBe(sentenceId);
    expect(lessonItem(ctx, { ...word, retry: undefined }, "fill")!.sentenceId).not.toBe(sentenceId);
  });

  it("knows whether there is another one to fill in", () => {
    const has = (count: (n: number) => boolean) => {
      const v = vocab.find(
        (x) => count((byWord.get(x.simplified) ?? []).length) && lessonItem(ctx, { id: x.id, used: [] }, "fill"),
      )!;
      return hasOtherFill(ctx, v.id, lessonItem(ctx, { id: v.id, used: [] }, "fill")!.sentenceId);
    };
    expect(has((n) => n === 1)).toBe(false);
    expect(has((n) => n > 10)).toBe(true);
  });

  it("repeats less when a lesson is redone", () => {
    const share = (remember: boolean) => {
      let same = 0;
      let total = 0;
      for (const v of vocab.slice(600, 660)) {
        const first = playWord(v.id, []);
        for (const id of playWord(v.id, remember ? first : [])) {
          total++;
          if (first.includes(id)) same++;
        }
      }
      return same / total;
    };
    const before = share(false);
    const after = share(true);
    // Measured 0.89 → 0.63; many words only have a few sentences.
    expect(after).toBeLessThan(before - 0.15);
  }, 60_000);
});

describe("which way round an exercise goes", () => {
  const words = vocab.slice(600, 640).map((v) => ({ id: v.id, used: [] }));

  it("is reading or translating at the last stage, never neither if one works", () => {
    for (const w of words) {
      const can = (type: "read" | "translate") => lessonItem(ctx, w, type) !== null;
      const type = (chineseFirst: boolean) => stageItem(ctx, w, "translate", chineseFirst)?.type;
      expect(type(true)).toBe(can("read") ? "read" : can("translate") ? "translate" : undefined);
      expect(type(false)).toBe(can("translate") ? "translate" : can("read") ? "read" : undefined);
    }
  });


  it("alternates, and swaps when the lesson is redone", () => {
    const ways = (seen: Record<string, string[]>) => {
      let run = startRun(["a", "b", "c", "d", "e"], seen);
      return Array.from({ length: 10 }, () => {
        const way = isChineseFirst(run);
        run = grade(run, { outcome: "correct" }, () => true);
        return way;
      });
    };
    const first = ways({});
    first.forEach((way, i) => i && expect(way).toBe(!first[i - 1]));
    expect(ways({ a: ["s1", "s2", "s3"] })).toEqual(first.map((way) => !way));
  });

  it("turns round after a missed translation rather than repeat its sentence", () => {
    // Only the first of its three is short and easy enough to type.
    const id = vocab.find((v) => v.simplified === "随")!.id;
    const word = { id, used: ["hsk3-0338"], translateMisses: 1 };
    const ask = (w: Parameters<typeof stageItem>[1]) => stageItem(ctx, w, "translate", false)!;
    expect(ask({ ...word, retry: "hsk3-0338" })).toMatchObject({ sentenceId: "hsk3-0338", type: "translate" });
    expect(ask(word).type).toBe("read");
    expect(ask(word).sentenceId).not.toBe("hsk3-0338");
    // Nothing missed: keep to the direction whose turn it is.
    expect(ask({ ...word, translateMisses: 0 }).type).toBe("translate");
  });

  it("asks a missed sentence once more after the flashcard, then another one", () => {
    const v = vocab.find((x) => (byWord.get(x.simplified) ?? []).length > 10)!;
    let run: Run = { ...startRun([v.id]), part: 2 };
    run = { ...run, words: [{ ...run.words[0], stage: 3, shown: 3 }] };
    const ask = () => {
      const [word] = run.words;
      return stageItem(ctx, word, STAGES[word.stage] as Exclude<Stage, "flash">, isChineseFirst(run))!;
    };
    const answer = (outcome: "correct" | "miss") => {
      const item = ask();
      run = grade(run, { outcome, sentenceId: item.sentenceId }, () => true);
      return item;
    };
    const flashcard = () => (run = grade(run, { outcome: "correct" }, () => true));
    const missed = answer("miss");
    flashcard();
    expect(answer("miss").sentenceId).toBe(missed.sentenceId);
    flashcard();
    expect(answer("correct").sentenceId).not.toBe(missed.sentenceId);
    expect(run.words[0].state).toBe("done");
  });

  it("keeps to the meaning that was missed", () => {
    const v = vocab.find((x) => (byWord.get(x.simplified) ?? []).length > 10)!;
    const ids = byWord.get(v.simplified)!.map((s) => s.id);
    const meanings = [ids.slice(3), ids.slice(0, 3)].map((s, i) => ({ en: [String(i)], hsk: 1, s }));
    const two = { ...ctx, meanings: (w: string) => (w === v.simplified ? meanings : []) };
    for (let i = 0; i < 20; i++) {
      const next = lessonItem(two, { id: v.id, used: [ids[0]], missed: ids[0] }, "fill")!;
      expect(ids.slice(1, 3)).toContain(next.sentenceId);
    }
  });
});
