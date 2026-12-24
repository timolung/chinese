// On the real vocabulary and sentences.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { startNextPart, startRun } from "../lesson/engine.ts";
import { addCard, addReview } from "../lesson/mixedReview.ts";
import { needWeight } from "../review/need.ts";
import { createInitial, markLearned } from "../review/sm2.ts";
import { makeItem, type BuildCtx } from "../sentence-practice/buildItems.ts";
import { looksLike } from "../sentence-practice/distractors.ts";
import { seeded } from "../sentence-practice/rng.ts";
import type { Sentence } from "../sentences/types.ts";
import { lessonCard, lessonReviewItem, lookalikeIn } from "./lessonReviewItem.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}`, "utf8"));
const rawVocab = read("vocab.json");
const vocab: Vocab[] = Array.isArray(rawVocab) ? rawVocab : rawVocab.vocab;
const rawCorpus = read("sentence-corpus.json");
const sentences: Sentence[] = Array.isArray(rawCorpus) ? rawCorpus : rawCorpus.sentences;
const byWord = new Map<string, Sentence[]>();
for (const s of sentences)
  for (const t of new Set(s.tok)) byWord.set(t, [...(byWord.get(t) ?? []), s]);

const one = vocab.filter((v) => v.hsk_level === 1);
const lesson = one.slice(100, 105);
const known = one.slice(0, 100);
const progress: Record<string, ProgressRow> = {};
for (const v of known) progress[v.id] = markLearned(null, v.id);

const ctx = (seed: number, p = progress): BuildCtx => ({
  corpus: { byWord, byId: new Map(sentences.map((s) => [s.id, s])) },
  vocab,
  vocabById: new Map(vocab.map((v) => [v.id, v])),
  vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
  progress: p,
  rng: seeded(seed),
});
const row = (status: "learning" | "learned", misses: number): ProgressRow => ({
  ...createInitial("w"),
  status,
  review_count: 20,
  correct_count: 20 - misses,
  due: "2999-01-01T00:00:00Z",
});
const run = startRun(lesson.map((v) => v.id));

describe("review sentences in a lesson", () => {
  it("are on known words from outside the lesson, never the same one twice", () => {
    let r = run;
    const ids = new Set(known.map((v) => v.id));
    for (let seed = 1; seed <= 8; seed++) {
      const item = lessonReviewItem(ctx(seed), r, lesson)!;
      expect(ids.has(item.wordId)).toBe(true);
      expect(r.reviews?.some((x) => x.id === item.wordId) ?? false).toBe(false);
      r = addReview(r, item.wordId);
    }
  });

  it("never test a lesson word or use a sentence with one", () => {
    // The lesson's words are being learned by now, so they'd be likely picks.
    const p = { ...progress };
    for (const v of lesson) p[v.id] = row("learning", 10);
    const words = new Set(lesson.map((v) => v.simplified));
    for (let seed = 1; seed <= 60; seed++) {
      const c = ctx(seed, p);
      const item = lessonReviewItem(c, seed % 2 ? run : startNextPart(run), lesson)!;
      expect(words.has(item.word)).toBe(false);
      expect(c.corpus.byId.get(item.sentenceId)!.tok.some((t) => words.has(t))).toBe(false);
    }
  });

  it("favour words being learned, then often missed, then the rest", () => {
    const weights = [
      needWeight(row("learning", 10)),
      needWeight(row("learned", 10)),
      needWeight(row("learned", 0)),
    ];
    expect(weights).toEqual([30, 6, 1]);
    expect(needWeight({ ...row("learned", 0), due: "2020-01-01T00:00:00Z" })).toBe(2);

    // 5 being learned among 95 learned: about 58% of the weight.
    const p = { ...progress };
    const weak = known.slice(0, 5).map((v) => v.id);
    for (const id of weak) p[id] = row("learning", 10);
    let hits = 0;
    for (let seed = 1; seed <= 200; seed++)
      if (weak.includes(lessonReviewItem(ctx(seed * 7919, p), run, lesson)!.wordId)) hits++;
    expect(hits / 200).toBeGreaterThan(0.35);
  });

  it("are only fill-ins in part 1, and any exercise in part 2", () => {
    // Enough known words for every exercise to have sentences.
    const p = Object.fromEntries(vocab.slice(0, 1500).map((v) => [v.id, markLearned(null, v.id)]));
    const types = (r: typeof run) =>
      new Set(Array.from({ length: 60 }, (_, seed) => lessonReviewItem(ctx(seed, p), r, lesson)!.type));
    expect([...types(run)]).toEqual(["fill"]);
    expect([...types(startNextPart(run))].sort()).toEqual(["fill", "order", "read", "translate"]);
  });

  it("are left out when nothing is known", () => {
    expect(lessonReviewItem(ctx(1, {}), run, lesson)).toBeNull();
  });
});

describe("fill-in choices in a lesson", () => {
  it("usually include another lesson word, never repeated", () => {
    const words = new Set(lesson.map((v) => v.simplified));
    let mixed = 0;
    let total = 0;
    for (const v of lesson)
      for (let seed = 1; seed <= 20; seed++) {
        const item = makeItem(ctx(seed), v.id, ["fill"], 1, undefined, Infinity, lesson);
        if (!item) continue;
        const others = item.choices!.filter((c) => words.has(c) && c !== v.simplified);
        expect(new Set(item.choices).size).toBe(item.choices!.length);
        expect(item.choices!.length).toBe(item.blanks!.length === 1 ? 4 : 6);
        total++;
        if (others.length > 0) mixed++;
      }
    expect(total).toBeGreaterThan(0);
    expect(mixed / total).toBeGreaterThan(0.8);
  });

  it("include words that look like the answer, and as many that look like another", () => {
    const five = ["安全", "便宜", "教室", "请", "时间"].map((w) => vocab.find((v) => v.simplified === w)!);
    let own = 0;
    let other = 0;
    let total = 0;
    for (const v of five)
      for (let seed = 1; seed <= 20; seed++) {
        const item = makeItem(ctx(seed * 31), v.id, ["fill"], 1, undefined, Infinity, five);
        if (item?.blanks?.length !== 1) continue;
        const wrong = item.choices!.filter((c) => !five.some((f) => f.simplified === c));
        total++;
        if (wrong.some((c) => looksLike(c, v.simplified))) own++;
        const peer = item.choices!.find((c) => c !== v.simplified && five.some((f) => f.simplified === c));
        if (peer && wrong.some((c) => looksLike(c, peer))) other++;
      }
    expect(total).toBeGreaterThan(20);
    expect(own / total).toBeGreaterThan(0.8);
    expect(other / total).toBeGreaterThan(0.6);
  });
});

describe("look-alikes", () => {
  it("share a character, or are single characters that look alike", () => {
    expect(looksLike("安全", "安静")).toBe(true);
    expect(looksLike("请", "情")).toBe(true);
    expect(looksLike("情", "请")).toBe(true);
    // Both could fit the same sentence.
    expect(looksLike("时候", "有时候")).toBe(false);
    expect(looksLike("挨", "挨着")).toBe(false);
    expect(looksLike("安全", "安全")).toBe(false);
    expect(looksLike("安全", "学校")).toBe(false);
  });
});

describe("extra flashcards in a lesson", () => {
  const p = Object.fromEntries(vocab.slice(0, 1500).map((v) => [v.id, markLearned(null, v.id)]));

  it("are known words that look like a lesson word, never the same twice", () => {
    let r = run;
    for (let seed = 1; seed <= 5; seed++) {
      const card = lessonCard(ctx(seed, p), r, lesson)!;
      expect(lookalikeIn(lesson, card)).toBeDefined();
      expect(lesson.some((v) => v.simplified === card.simplified)).toBe(false);
      expect(r.cards?.some((c) => c.id === card.id) ?? false).toBe(false);
      r = addCard(r, card.id);
    }
  });

  it("are other known words when none look alike, and none when nothing is known", () => {
    const other = vocab.find((v) => !lookalikeIn(lesson, v) && !lesson.includes(v))!;
    const only = { [other.id]: markLearned(null, other.id) };
    expect(lessonCard(ctx(1, only), run, lesson)?.id).toBe(other.id);
    expect(lessonCard(ctx(1, {}), run, lesson)).toBeNull();
  });

  it("lead every second sentence too", () => {
    const like = (r: typeof run) =>
      Array.from({ length: 40 }, (_, seed) => lessonReviewItem(ctx(seed, p), r, lesson)!).filter(
        (i) => lookalikeIn(lesson, vocab.find((v) => v.id === i.wordId)!),
      ).length;
    expect(like(run)).toBeLessThan(15);
    expect(like(addReview(run, "x"))).toBeGreaterThan(35);
  });
});
