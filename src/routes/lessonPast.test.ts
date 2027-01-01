import { describe, expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { gradeOpening } from "../lesson/opening.ts";
import { nextWord, startNextPart, startRun } from "../lesson/engine.ts";
import { openNextPart } from "../lesson/opening.ts";
import { createInitial } from "../review/sm2.ts";
import { chooseBlanks } from "../sentence-practice/blanks.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { pickSentence } from "../sentence-practice/pickSentence.ts";
import type { Item } from "../sentence-practice/types.ts";
import type { Sentence } from "../sentences/types.ts";
import { answersIn, isFirstAsk, readIn, withWaiting } from "./lessonPast.ts";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 31);
const WORDS = ["我", "妈妈", "昨天", "买", "苹果", "水果", "喜欢", "很"];
const vocab = WORDS.map((w) => ({ id: `id:${w}`, simplified: w, pinyin: "", english: [w], hsk_level: 1, freq_rank: 500 }) as Vocab);
const row = (w: number, ago: number): ProgressRow => ({
  ...createInitial("x"),
  status: "learned",
  data: JSON.stringify({ past: { w, r: "1", t: NOW - ago * DAY } }),
});
const ctx = (progress: Record<string, ProgressRow>) =>
  ({
    vocab,
    vocabById: new Map(vocab.map((v) => [v.id, v])),
    vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
    progress,
  }) as unknown as BuildCtx;
const known = Object.fromEntries(vocab.map((v) => [v.id, row(9, 1)]));
const S = (id: string, ...tok: string[]): Sentence => ({ id, tok: [...tok, "。"], zh: tok.join("") + "。", py: "", lvl: 1 }) as Sentence;
const tok = ["我", "妈妈", "昨天", "买", "苹果", "。"];
const item = (over: Partial<Item> = {}) => ({ type: "fill", wordId: "id:苹果", word: "苹果", blanks: [2, 4], ...over }) as Item;

describe("the words of a sentence", () => {
  it("that were asked are right or wrong each by itself", () => {
    const answers = (picked: string, grade: "correct" | "close" | "wrong") => answersIn(ctx(known), item(), tok, grade, picked).map((a) => `${a.id} ${a.right}`);
    expect(answers("昨天|苹果", "correct")).toEqual(["id:苹果 true", "id:昨天 true"]);
    expect(answers("很|苹果", "close")).toEqual(["id:苹果 true", "id:昨天 false"]);
    expect(answers("昨天|水果", "wrong")).toEqual(["id:苹果 false", "id:昨天 true"]);
    expect(answersIn(ctx(known), item({ type: "order", blanks: undefined }), tok, "close")).toEqual([{ id: "id:苹果", right: true }]);
  });

  it("are read if they weren't asked or looked up", () => {
    expect(readIn(ctx(known), item(), tok, new Set(["买"]))).toEqual(["id:我", "id:妈妈"]);
    expect(readIn(ctx(known), item({ type: "read" }), tok, new Set())).toEqual(["id:我", "id:妈妈", "id:昨天", "id:买"]);
  });
});

describe("words waiting to come back", () => {
  const waiting = { ...known, "id:水果": row(1, 9), "id:昨天": row(1, 5), "id:买": row(1, 4) };
  const pick = (progress: Record<string, ProgressRow>, candidates: Sentence[], lesson = true) => {
    const c = lesson ? withWaiting(ctx(progress), NOW) : ctx(progress);
    const from = { candidates, word: "我", wordLevel: 1, type: "read" as const, progress, vocabByHeadword: c.vocabByHeadword, waiting: c.waiting };
    return new Set(Array.from({ length: 40 }, (_, i) => [undefined, 3].map((maxUnknown) => pickSentence({ ...from, maxUnknown, rng: () => ((i * 7) % 40) / 40 })!.id)).flat());
  };
  const plain = S("plain", "我", "喜欢", "苹果");
  const withOne = S("one", "我", "喜欢", "水果");

  it("decide between equally easy sentences, only in lessons", () => {
    expect(pick(waiting, [plain, withOne])).toEqual(new Set(["one"]));
    expect(pick(known, [plain, withOne])).toEqual(new Set(["plain", "one"]));
    expect(pick(waiting, [plain, withOne], false)).toEqual(new Set(["plain", "one"]));
  });

  it("don't make up for a harder sentence", () => {
    const rest: Record<string, ProgressRow> = { ...waiting };
    delete rest["id:喜欢"];
    const easiest = pickSentence({
      candidates: [S("harder", "我", "喜欢", "水果"), S("easy", "我", "买", "苹果")], word: "我", wordLevel: 1, type: "read", progress: rest,
      vocabByHeadword: ctx(rest).vocabByHeadword, waiting: withWaiting(ctx(rest), NOW).waiting, maxUnknown: 3, rng: () => 0.3,
    });
    expect(easiest!.id).toBe("easy");
  });

  it("are the second blank, the one furthest past its wait", () => {
    const sentence = S("long", "我", "妈妈", "昨天", "买", "苹果", "喜欢");
    const blanks = (lesson: boolean) =>
      new Set(Array.from({ length: 30 }, (_, i) => {
        const c = lesson ? withWaiting(ctx(waiting), NOW) : ctx(waiting);
        const draws = [0, i / 30];
        return chooseBlanks({ sentence, target: "苹果", progress: waiting, vocabByHeadword: c.vocabByHeadword, waiting: c.waiting, rng: () => draws.shift()! }).join();
      }));
    expect(blanks(true)).toEqual(new Set(["2,4"]));
    expect(blanks(false).size).toBe(5);
  });
});

it("a lesson word's answer counts at its first card in a part, and not right after a miss", () => {
  const run = startRun(vocab.slice(0, 5).map((v) => v.id));
  const word = nextWord(run)!;
  expect(isFirstAsk(run, word)).toBe(true);
  expect(isFirstAsk(run, { ...word, shown: 1 })).toBe(false);
  expect(isFirstAsk(run, { ...word, stage: 1, shown: 1 })).toBe(true);
  expect(isFirstAsk(run, { ...word, stage: 1, shown: 2, missed: "s1" })).toBe(false);
  let part = openNextPart({ ...run, part: 1 });
  for (let i = 0; i < 5; i++) {
    expect(isFirstAsk(part, word)).toBe(true);
    part = gradeOpening(part, "again");
  }
  expect(isFirstAsk(part, word)).toBe(false); // its extra looks
  expect(startNextPart(run).part).toBe(1);
});
