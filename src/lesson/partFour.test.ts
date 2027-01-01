import { describe, expect, it } from "vitest";
import vocabJson from "../../data/vocab.json";
import type { Progress, Vocab } from "../data/types.ts";
import { markLearned } from "../review/sm2.ts";
import { atStory, startNextPart, startRun, type Run } from "./engine.ts";
import { CARDS, cardDone, otherWords, scoreToReach, toNextPart } from "./partFour.ts";

const vocab = vocabJson as Vocab[];
const lesson = vocab.slice(0, 5).map((v) => v.id);
const row = (v: Vocab, status: "learning" | "learned") => ({ ...markLearned(null, v.id), status });
const progressOf = (learned: number, learning = 0): Progress =>
  Object.fromEntries(
    vocab.slice(0, 5 + learned + learning).map((v, i) => [v.id, row(v, i < 5 + learned ? "learned" : "learning")]),
  );
// Part 3, about to end.
const run: Run = startNextPart(startNextPart(startRun(lesson)));

describe("part 4", () => {
  it("has the ten other words furthest past their wait", () => {
    const progress = progressOf(200);
    const ago = (days: number, r = "111") => JSON.stringify({ past: { w: 1, r, t: Date.now() - days * 86_400_000 } });
    const first = vocab.slice(50, 60).map((v) => v.id);
    for (const id of first) progress[id] = { ...progress[id], last_reviewed: "", data: ago(9) };
    const { left } = toNextPart(run, vocab, progress).partFour!;
    expect(new Set(left)).toEqual(new Set(first));
    for (const id of left) expect(lesson).not.toContain(id);

    // Of those missed often lately, three at most.
    for (const id of first.slice(0, 8)) progress[id] = { ...progress[id], data: ago(20, "000") };
    const some = toNextPart(run, vocab, progress).partFour!.left;
    expect(some).toHaveLength(CARDS);
    expect(some.filter((id) => first.slice(0, 8).includes(id))).toHaveLength(3);
  });

  it("has fewer when fewer are known, and is left out when none are", () => {
    expect(toNextPart(run, vocab, progressOf(4)).partFour!.left).toHaveLength(4);
    const none = toNextPart(run, vocab, progressOf(0));
    expect(none.partFour).toBeUndefined();
    expect(atStory(none)).toBe(true);
  });

  it("never has a lesson word under another id", () => {
    const text = new Set(vocab.slice(0, 5).map((v) => v.simplified));
    for (const v of otherWords(run, vocab, progressOf(500))) expect(text.has(v.simplified)).toBe(false);
  });

  it("goes card by card, then on to the story", () => {
    let next = toNextPart(run, vocab, progressOf(4));
    for (let i = 0; i < 4; i++) next = cardDone(next, next.partFour!.left[0], "correct");
    expect(next.partFour).toEqual({ left: [], done: 4 });
    expect(atStory(toNextPart(next, vocab, progressOf(4)))).toBe(true);
  });

  it("asks for half the best score, from 10 to 30", () => {
    expect([0, 24, 45, 80].map(scoreToReach)).toEqual([10, 12, 23, 30]);
  });
});
