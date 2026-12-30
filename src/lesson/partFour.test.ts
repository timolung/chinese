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
  it("has ten other words, those being learned several times as often", () => {
    const progress = progressOf(200, 20);
    const learning = new Set(vocab.slice(205, 225).map((v) => v.id));
    const seen = { learning: 0, learned: 0 };
    let s = 1;
    const rng = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    for (let i = 0; i < 300; i++) {
      const next = toNextPart(run, vocab, progress, rng);
      expect(next.part).toBe(3);
      const { left } = next.partFour!;
      expect(new Set(left).size).toBe(CARDS);
      for (const id of left) {
        expect(lesson).not.toContain(id);
        seen[learning.has(id) ? "learning" : "learned"]++;
      }
    }
    expect(seen.learning / 20 / (seen.learned / 200)).toBeGreaterThan(3);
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
