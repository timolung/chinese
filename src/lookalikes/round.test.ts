import { describe, expect, it } from "vitest";
import type { Progress, Vocab } from "../data/types.ts";
import { toMeaning } from "../games/meaning.ts";
import { answer, askable, next, startRound, summarize, type Deck, type Lookalikes, type Rng } from "./round.ts";

const word = (simplified: string, pinyin = simplified) =>
  ({ id: simplified, simplified, pinyin }) as Vocab;
const row = (status: string, misses = 0) => ({
  status,
  review_count: 5 + misses,
  correct_count: 5,
});
const seeded = (seed: number): Rng => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

const lookalikes = {
  情: "清晴请睛", 请: "情清晴", 己: "已", 末: "未", 很: "根跟", 买: "卖", 妈: "吗码", 作: "昨做",
};
const vocab = [
  word("爱情"), word("心情"), word("请"), word("自己"), word("周末"),
  word("很"), word("买"), word("妈妈"), word("清楚"), word("跟"),
  word("工作", "gōngzuò"), word("工做", "gōngzuò"),
];
const learn = (...words: string[]) =>
  Object.fromEntries(words.map((w) => [w, row("learned")])) as unknown as Progress;
// Asks every studied word, as the Games page does with no filter.
const deckOf = (vocab: Vocab[], progress: Progress, lookalikes: Lookalikes): Deck => ({
  words: vocab.filter((v) => (progress[v.id]?.status ?? "new") !== "new"),
  vocab,
  progress,
  lookalikes,
});
const all = learn("爱情", "心情", "请", "自己", "周末", "很", "买", "妈妈");
const deck = deckOf(vocab, all, lookalikes);

describe("askable", () => {
  it("offers studied look-alikes first, at most three", () => {
    const progress = { ...learn("爱情", "请"), 清楚: row("learning") } as unknown as Progress;
    expect(askable(deckOf(vocab, progress, lookalikes)).get("情")![0].wrong).toEqual(["清", "请", "晴"]);
  });
  it("skips words not studied yet", () => {
    const progress = { ...learn("爱情"), 心情: row("new") } as unknown as Progress;
    expect(askable(deckOf(vocab, progress, lookalikes)).get("情")).toHaveLength(1);
  });
  it("never offers a character that makes a word with the same sound", () => {
    expect(askable(deckOf(vocab, learn("工作"), lookalikes)).get("作")![0].wrong).toEqual(["昨"]);
  });
});

describe("answering in English", () => {
  const english: Record<string, string[]> = {
    情: ["feeling"], 请: ["please", "to invite"], 清: ["clear"], 晴: ["clear", "fine"], 睛: ["eye"],
    己: ["oneself"], 已: ["already"],
  };
  const meaning = (c: string) => (english[c] ? toMeaning(english[c]) : null);
  it("offers only characters whose meanings differ from each other", () => {
    const got = askable({ ...deck, meaning });
    expect(got.get("情")![0].wrong).toContain("请");
    expect(got.get("情")![0].wrong.filter((c) => c === "清" || c === "晴")).toHaveLength(1);
    expect(got.get("己")![0].wrong).toEqual(["已"]);
  });
  it("skips characters without a usable meaning", () => {
    expect(askable({ ...deck, meaning }).has("很")).toBe(false);
  });
});

describe("startRound", () => {
  it("asks about different characters, each with one right choice", () => {
    for (let seed = 0; seed < 50; seed++) {
      const { questions } = startRound(deck, seeded(seed))!;
      expect(new Set(questions.map((q) => q.answer)).size).toBe(questions.length);
      for (const q of questions) {
        expect(q.choices.filter((c) => c === q.answer)).toHaveLength(1);
        expect(q.choices.length).toBeGreaterThan(1);
        expect(new Set(q.choices).size).toBe(q.choices.length);
      }
    }
  });
  it("needs four characters to ask about", () => {
    expect(startRound(deckOf(vocab, learn("请", "买", "很"), lookalikes))).toBeNull();
  });
  it("asks more about words that get missed", () => {
    const many = Array.from({ length: 40 }, (_, i) => String.fromCharCode(0x4e00 + i));
    const big = deckOf(
      many.map((c) => word(c)),
      Object.fromEntries(many.map((c, i) => [c, row("learned", i === 0 ? 9 : 0)])) as unknown as Progress,
      Object.fromEntries(many.map((c) => [c, "龘"])),
    );
    let weak = 0;
    let usual = 0;
    for (let seed = 0; seed < 200; seed++) {
      const asked = startRound(big, seeded(seed))!.questions.map((q) => q.answer);
      if (asked.includes(many[0])) weak++;
      if (asked.includes(many[1])) usual++;
    }
    expect(weak).toBeGreaterThan(usual * 2);
  });
});

describe("a round", () => {
  const q = (w: string, a: string, ...wrong: string[]) => ({
    word: vocab.find((v) => v.simplified === w)!, answer: a, choices: [a, ...wrong], retry: false,
  });
  const start = { questions: [q("爱情", "情", "请", "清"), q("自己", "己", "已")], answers: [], index: 0 };

  it("brings a miss back once, in another word, with the same mix-up", () => {
    let r = answer(start, "请", deck, seeded(1));
    expect(r.questions).toHaveLength(3);
    expect(r.questions[2]).toMatchObject({ answer: "情", retry: true, word: { simplified: "心情" } });
    expect(r.questions[2].choices).toContain("请");
    r = answer(next(r), "己", deck);
    r = answer(next(r), "清", deck);
    expect(r.questions).toHaveLength(3); // a second miss isn't asked again
    expect(summarize(r)).toMatchObject({
      asked: 2,
      firstTry: 1,
      mixUps: [{ answer: "情", picked: "请" }, { answer: "情", picked: "清" }],
    });
  });
  it("reuses the word when there is no other", () => {
    const r = answer({ ...start, index: 1, answers: [{ question: start.questions[0], picked: "情" }] }, "已", deck);
    expect(r.questions[2].word.simplified).toBe("自己");
  });
  it("ignores a second tap and waits for an answer", () => {
    const r = answer(start, "情", deck);
    expect(answer(r, "请", deck)).toBe(r);
    expect(next(start)).toBe(start);
  });
  it("lists each mix-up once, whichever way round", () => {
    const answers = [
      { question: q("爱情", "情", "请"), picked: "请" },
      { question: q("请", "请", "情"), picked: "情" },
    ];
    expect(summarize({ questions: [], answers, index: 2 }).mixUps).toHaveLength(1);
  });
});
