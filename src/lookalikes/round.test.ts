import { describe, expect, it } from "vitest";
import type { Progress, Vocab } from "../data/types.ts";
import { toMeaning } from "../games/meaning.ts";
import { questionsFor } from "./questions.ts";
import { answer, BONUS_MS, earnedSince, hasEnded, isOver, livesLeft, MISS_MS, mixUpsIn, msEarned, msLeft, msTaken, next, paceOf, prizeOf, prizeWon, rightCount, ROUND_MS, startRound, type Deck, type Lookalikes, type Rng, type Round } from "./round.ts";

const word = (simplified: string, pinyin = simplified) =>
  ({ id: simplified, simplified, pinyin, english: [simplified] }) as Vocab;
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

// One-character words, each with a look-alike. The first was missed `misses` times.
function bigDeck(size: number, misses = 0): Deck {
  const chars = Array.from({ length: size }, (_, i) => String.fromCharCode(0x4e00 + i));
  return deckOf(
    chars.map((c) => word(c)),
    Object.fromEntries(chars.map((c, i) => [c, row("learned", i === 0 ? misses : 0)])) as unknown as Progress,
    Object.fromEntries(chars.map((c) => [c, "龘"])),
  );
}

describe("questionsFor", () => {
  it("offers studied look-alikes first, at most three", () => {
    const progress = { ...learn("爱情", "请"), 清楚: row("learning") } as unknown as Progress;
    const qs = questionsFor(deckOf(vocab, progress, lookalikes), seeded(1));
    expect(qs.find((q) => q.word.id === "爱情")?.choices.sort()).toEqual(["情", "清", "请", "晴"].sort());
    expect(qs.some((q) => q.word.id === "心情")).toBe(false);
  });
  it("excludes homophones among both similar and random choices", () => {
    const words = [word("包", "bāo"), word("胞", "bāo"), word("工作", "gōngzuò"), ...vocab.slice(0, 6), word("工做", "gōngzuò")];
    const game = deckOf(words, learn("包", "工作"), { 包: "泡苞", 作: "昨做" });
    const gloss = { 苞: { pinyin: "bāo" } };
    for (const meaning of [undefined, (c: string) => toMeaning([c])]) {
      for (const q of questionsFor({ ...game, gloss, meaning }, seeded(1))) {
        expect(q.choices).toHaveLength(4);
        expect(q.choices).toContain(q.answer === "包" ? "泡" : "昨");
        const invalid = q.answer === "包" ? ["胞", "苞"] : ["做"];
        expect(q.choices.some((c) => invalid.includes(c))).toBe(false);
      }
    }
  });
  it("excludes overlapping English choices and skips characters without meanings", () => {
    const english: Record<string, string> = { 情: "feeling", 请: "please", 清: "clear", 晴: "clear", 睛: "eye" };
    const meaning = (c: string) => english[c] ? toMeaning([english[c]]) : null;
    const [q] = questionsFor({ ...deckOf(vocab, learn("爱情"), lookalikes), meaning }, seeded(8));
    expect(q.answer).toBe("情");
    expect(q.choices.map((c) => english[c]).sort()).toEqual(["clear", "eye", "feeling", "please"]);
  });
  it("covers ten selected words even with no look-alikes, in either language", () => {
    const words = vocab.slice(0, 10);
    const game = { ...deck, words, lookalikes: {} };
    for (const meaning of [undefined, (c: string) => toMeaning([c])]) {
      const round = startRound({ ...game, meaning }, seeded(4))!;
      expect(round.goal).toBe(10);
      expect(new Set(round.questions.map((q) => q.word))).toEqual(new Set(words));
      for (const q of round.questions) expect(new Set(q.choices).size).toBe(4);
    }
  });
  it("varies the blank between games but asks only once per word", () => {
    const game = { ...deck, lookalikes: { ...lookalikes, 爱: "受" } };
    const blanks = Array.from({ length: 30 }, (_, i) =>
      questionsFor(game, seeded(i)).find((q) => q.word.id === "爱情")!.answer);
    expect(new Set(blanks)).toEqual(new Set(["爱", "情"]));
  });
});

describe("startRound", () => {
  it("asks about different words, each with one right choice", () => {
    for (let seed = 0; seed < 50; seed++) {
      const { questions } = startRound(deck, seeded(seed))!;
      expect(new Set(questions.map((q) => q.word))).toEqual(new Set(deck.words));
      for (const q of questions) {
        expect(q.choices.filter((c) => c === q.answer)).toHaveLength(1);
        expect(q.choices.length).toBe(4);
        expect(new Set(q.choices).size).toBe(q.choices.length);
      }
    }
  });
  it("needs four words to ask about", () => {
    expect(startRound(deckOf(vocab, learn("请", "买", "很"), lookalikes))).toBeNull();
  });
  it("asks about every word there is", () => {
    for (const size of [7, 120, 500]) {
      const round = startRound(bigDeck(size), seeded(size))!;
      expect(round.goal).toBe(size);
      expect(new Set(round.questions.map((q) => q.answer)).size).toBe(size);
    }
  });
  it("asks earlier about words that get missed", () => {
    const big = bigDeck(40, 9);
    const [first, second] = big.words.map((w) => w.simplified);
    let weak = 0;
    let usual = 0;
    for (let seed = 0; seed < 200; seed++) {
      const asked = startRound(big, seeded(seed))!.questions.slice(0, 10).map((q) => q.answer);
      if (asked.includes(first)) weak++;
      if (asked.includes(second)) usual++;
    }
    expect(weak).toBeGreaterThan(usual * 2);
  });
});

describe("a round", () => {
  const q = (w: string, a: string, ...wrong: string[]) => ({
    word: vocab.find((v) => v.simplified === w)!, answer: a, choices: [a, ...wrong], retry: false,
  });
  const start: Round = {
    goal: 2, questions: [q("爱情", "情", "请", "清"), q("自己", "己", "已")], answers: [], index: 0, timeUp: false,
  };

  it("brings a miss back in the same word, with the same mix-up, until it is right", () => {
    let r = answer(start, "请", 900, deck, seeded(1));
    expect(r.questions).toHaveLength(3);
    expect(r.questions[2]).toMatchObject({ answer: "情", retry: true, word: { simplified: "爱情" } });
    expect(r.questions[2].choices).toContain("请");
    r = answer(next(r), "己", 900, deck);
    r = answer(next(r), "清", 900, deck);
    expect(r.questions[3]).toMatchObject({ answer: "情", retry: true });
    expect([rightCount(r), livesLeft(r), isOver(r)]).toEqual([1, 1, false]);
    r = answer(next(r), "情", 900, deck);
    expect([rightCount(r), livesLeft(r), isOver(r)]).toEqual([2, 1, true]);
    expect(mixUpsIn(r)).toMatchObject([
      { question: { answer: "情" }, picked: "请" },
      { question: { answer: "情" }, picked: "清" },
    ]);
  });
  it("reuses the word when there is no other", () => {
    const first = answer(start, "情", 900, deck);
    expect(answer(next(first), "已", 900, deck).questions[2].word.simplified).toBe("自己");
  });
  it("does not retry in a word where the mistaken choice would also fit", () => {
    const words = [word("他人", "tārén"), word("他们", "tāmen"), word("她们", "tāmen")];
    const game = deckOf(words, learn("他人", "他们"), { 他: "她地" });
    const question = { word: words[0], answer: "他", choices: ["他", "她", "地"], retry: false };
    const again = answer({ ...start, questions: [question] }, "她", 900, game).questions[1];
    expect(again.word.simplified).toBe("他人");
    expect(again.choices).toContain("她");
  });
  it("ignores a second tap and waits for an answer", () => {
    const r = answer(start, "情", 900, deck);
    expect(answer(r, "请", 900, deck)).toBe(r);
    expect(next(start)).toBe(start);
  });
  it("lists each mix-up once, whichever way round", () => {
    const answers = [
      { question: q("爱情", "情", "请"), picked: "请", ms: 900 },
      { question: q("请", "请", "情"), picked: "情", ms: 900 },
    ];
    expect(mixUpsIn({ ...start, answers, index: 2 })).toHaveLength(1);
  });

  // Answers until the round is over, missing the ones listed. Stops when the
  // clock does.
  const play = (size: number, missAt: number[], ms = 900) => {
    const big = bigDeck(size);
    let r = startRound(big, seeded(size))!;
    for (;;) {
      if (ms > msLeft(r)) return { ...r, timeUp: true };
      const { answer: right } = r.questions[r.index];
      r = answer(r, missAt.includes(r.answers.length) ? "龘" : right, ms, big, seeded(1));
      if (isOver(r)) return r;
      r = next(r);
    }
  };
  it("lasts a minute, and 5 seconds more for every 5 right", () => {
    const r = play(120, [], 2500);
    expect([rightCount(r), msEarned(r), msLeft(r)]).toEqual([38, 35_000, 0]);
    expect(msEarned(play(120, [0, 5, 6]))).toBe(0); // 4 right
  });
  it("only goes on forever at a second an answer, without a miss", () => {
    expect(msLeft(play(500, [], 1000))).toBe(ROUND_MS); // all 500 right
    expect(rightCount(play(500, [], 1200))).toBeLessThan(300);
    expect(livesLeft(play(500, Array.from({ length: 50 }, (_, i) => i * 10), 1000))).toBe(0);
  });
  it("goes on when the time earned comes just as it runs out", () => {
    const big = bigDeck(40);
    let r = startRound(big, seeded(1))!;
    for (const ms of [1000, 1000, 1000, 1000, ROUND_MS])
      r = next(answer(r, r.questions[r.index].answer, ms, big));
    expect([rightCount(r), msLeft(r), isOver(r)]).toEqual([5, BONUS_MS, false]);
  });
  it("says what an answer earned, and before it what it would: seconds, a life, both or nothing", () => {
    const big = bigDeck(60);
    const earned = (size: number, missAt: number[]) => {
      let r = startRound(big, seeded(1))!;
      for (let i = 0; ; i++) {
        const after = answer(r, missAt.includes(i) ? "龘" : r.questions[r.index].answer, 900, big, seeded(1));
        if (rightCount(after) > rightCount(r)) expect(prizeOf(r)).toEqual(earnedSince(r, after));
        expect(prizeOf(after)).toBeNull(); // answered
        expect(prizeWon(after)).toEqual(earnedSince(r, after));
        if (rightCount(after) === size) return earnedSince(r, after);
        r = next(after);
      }
    };
    expect(earned(4, [])).toBeNull();
    expect(earned(5, [])).toEqual({ seconds: 5, life: false });
    expect(earned(15, [])).toEqual({ seconds: 5, life: false }); // none lost
    expect(earned(15, [2])).toEqual({ seconds: 5, life: true });
    expect(earned(60, [2])).toBeNull(); // all right: the round is over
  });
  it("gets more intense as the clock runs down and with every right answer", () => {
    expect(paceOf(start, 0)).toBe(0);
    expect(paceOf(start, ROUND_MS / 2)).toBe(0.5);
    expect(paceOf(start, ROUND_MS * 2)).toBe(1);
    const quick = play(40, [], 500); // more time left than at the start
    expect(msLeft(quick)).toBeGreaterThan(ROUND_MS);
    expect(paceOf(quick, 0)).toBeCloseTo(40 / 60);
    expect(paceOf(play(120, [], 700), 0)).toBe(1);
  });
  it("counts all the time there was once it is up, also without a last answer", () => {
    const r = answer(start, "情", 900, deck);
    expect(msTaken(r)).toBe(900);
    expect(msTaken({ ...next(r), timeUp: true })).toBe(ROUND_MS);
    const late = play(120, [0], 2000);
    expect(msTaken(late)).toBe(ROUND_MS + msEarned(late));
    expect(msTaken(play(120, [0, 1, 2], 1000))).toBe(3 * (1000 + MISS_MS));
  });
  it("takes longer for a miss", () => {
    expect(msLeft(answer(start, "情", 900, deck))).toBe(ROUND_MS - 900);
    expect(msLeft(answer(start, "请", 900, deck))).toBe(ROUND_MS - 900 - MISS_MS);
    expect(rightCount(play(120, [2, 5], 2000))).toBeLessThan(rightCount(play(120, [], 2000)) - 4);
  });
  it("counts an answer just as time runs out, but no time beyond", () => {
    const r = answer(start, "情", ROUND_MS + 80, deck);
    expect([rightCount(r), msLeft(r), isOver(r)]).toEqual([1, 0, true]);
  });
  it("is over when the time is up with a question open", () => {
    expect(isOver(start)).toBe(false);
    expect(isOver({ ...start, timeUp: true })).toBe(true);
  });
  it("has only ended once the clock has, after a miss near the end", () => {
    const late = ROUND_MS - 1000;
    const miss = answer(start, "请", late, deck);
    expect([isOver(miss), hasEnded(miss)]).toEqual([true, false]);
    expect(hasEnded({ ...miss, timeUp: true })).toBe(true);
    expect(hasEnded(next(miss))).toBe(true);
    expect(hasEnded(answer(start, "情", ROUND_MS, deck))).toBe(true);
    expect(hasEnded(start)).toBe(false);
  });
  it("ends on the third miss", () => {
    const r = play(120, [3, 9, 16]);
    expect([rightCount(r), livesLeft(r), r.answers.length]).toEqual([14, 0, 17]);
    expect(msLeft(r)).toBe(ROUND_MS + 2 * BONUS_MS - 17 * 900 - 3 * MISS_MS);
  });
  it("ends when every word is right, so a few easy ones can't be farmed", () => {
    const r = play(10, [0, 4]);
    expect([rightCount(r), r.answers.length, livesLeft(r)]).toEqual([10, 12, 1]);
  });
  it("asks a missed character again five questions later", () => {
    const { questions, answers } = play(120, [3]);
    expect(questions[9]).toMatchObject({ retry: true, answer: answers[3].question.answer });
    expect(questions.filter((q) => q.retry)).toHaveLength(1);
  });
  it("gives a life back at 15 right", () => {
    expect(livesLeft(play(15, [4]))).toBe(3);
    expect(livesLeft(play(14, [4]))).toBe(2);
  });
});
