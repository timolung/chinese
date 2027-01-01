import { describe, expect, it } from "vitest";
import vocabJson from "../../data/vocab.json";
import type { Vocab } from "../data/types.ts";
import { answer, earnedSince, fallMs, hasWon, isOver, livesLeft, meaningOf, nextDrop, paceOf, prizeOf, prizeWon, SOON, startGame, startRound, type Game, type Rng } from "./game.ts";

const vocab = vocabJson as Vocab[];
const seeded = (seed: number): Rng => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
describe("meaningOf", () => {
  it("keeps the first meaning short", () => {
    const of = (...english: string[]) => meaningOf({ english } as Vocab);
    expect(of("country; nation; state")).toBe("country");
    expect(of("(after a number) and a half")).toBe("and a half");
    expect(of("(particle)")).toBe("(particle)");
    expect(of("see 掙扎|挣扎[zheng1 zha2]", "to earn")).toBe("to earn");
  });
});

describe("fallMs", () => {
  it("speeds up steadily with many words, then holds at the top speed", () => {
    expect(fallMs(0, 1000)).toBe(8000);
    for (let i = 1; i < 300; i++) {
      expect(fallMs(i, 1000)).toBeLessThanOrEqual(fallMs(i - 1, 1000));
      expect(fallMs(i - 1, 1000) - fallMs(i, 1000)).toBeLessThan(500);
    }
    expect(fallMs(28, 1000)).toBeGreaterThan(2000);
    expect(fallMs(29, 1000)).toBe(2000);
    expect(fallMs(999, 1000)).toBe(2000);
  });
  it("gets to top speed sooner with few words", () => {
    expect(fallMs(0, 18)).toBe(8000);
    expect(fallMs(14, 18)).toBe(2000);
    expect(fallMs(7, 8)).toBeGreaterThan(2500);
  });
});

describe("paceOf", () => {
  it("goes from 0 to 1 as words speed up, and stays there", () => {
    for (const goal of [8, 18, 30, 1000]) {
      expect(paceOf(0, goal)).toBe(0);
      for (let i = 1; i < 60; i++) {
        expect(paceOf(i, goal)).toBeGreaterThanOrEqual(paceOf(i - 1, goal));
        expect(paceOf(i, goal) === 1).toBe(fallMs(i, goal) === 2000);
      }
      expect(paceOf(59, goal)).toBe(1);
    }
  });
});

describe("a game", () => {
  it("needs a few studied words", () => {
    expect(startGame(vocab.slice(0, 7, vocab, {}, "english"))).toBeNull();
  });
  it.each(["english", "chinese"] as const)("draws %s choices without favoring the same part of speech", (language) => {
    const pool = vocab.slice(0, 40);
    const choices = (words: Vocab[]) => startGame(words, words, {}, language, seeded(7))!.drop.choices;
    expect(choices(pool)).toEqual(choices(pool.map((word) => ({ ...word, pos: "n" }))));
  });
  it("always has four different choices with one right, even with 8 words", () => {
    for (const studied of [vocab.slice(0, 8), vocab.filter((v) => v.hsk_level <= 3)]) {
      const rng = seeded(studied.length);
      let game = startGame(studied, vocab, {}, "english", rng)!;
      for (;;) {
        const { word, right, choices } = game.drop;
        expect(new Set(choices).size, word.simplified).toBe(4);
        expect(choices).toContain(right);
        if (game.queue.length === 0) break;
        game = nextDrop(game, rng);
      }
    }
  });
  it("fills up with words up to the level of the one asked", () => {
    const levels = new Map<string, number>();
    for (const { simplified: w, hsk_level } of vocab)
      levels.set(w, Math.min(hsk_level, levels.get(w) ?? 7));
    const filledUp = (level: number) => {
      const word = vocab.find((v) => v.hsk_level === level)!;
      const same = Array.from({ length: 8 }, () => word); // none can be a wrong choice
      return Array.from({ length: 40 }, (_, seed) => startGame(same, vocab, {}, "chinese", seeded(seed))!)
        .flatMap(({ drop }) => drop.choices.filter((c) => c !== drop.right))
        .map((c) => levels.get(c)!);
    };
    expect(new Set(filledUp(1))).toEqual(new Set([1]));
    expect(new Set(filledUp(4))).toEqual(new Set([1, 2, 3, 4]));
  });
  it("can ask for the Chinese word instead", () => {
    const rng = seeded(5);
    let game = startGame(vocab.slice(0, 60), vocab, {}, "chinese", rng)!;
    for (;;) {
      const { word, right, choices } = game.drop;
      expect(right).toBe(word.simplified);
      expect(choices).toContain(right);
      expect(new Set(choices).size).toBe(4);
      if (game.queue.length === 0) break;
      game = nextDrop(game, rng);
    }
  });
  it("is won by getting every word right; misses come back later", () => {
    for (const [size, goal] of [[8, 8], [20, 20], [500, 500]]) {
      for (let seed = 0; seed < 20; seed++) {
        const play = (missAt: number[]) => {
          const rng = seeded(seed);
          let game = startGame(vocab.slice(0, size), vocab, {}, "english", rng)!;
          for (;;) {
            const missed = missAt.includes(game.answers.length);
            game = answer(game, missed ? null : game.drop.right, 900);
            if (isOver(game)) return game;
            game = nextDrop(game, rng);
            if (missed && game.queue.length > 0)
              expect(game.drop.word).not.toBe(game.answers.at(-1)!.word);
          }
        };
        expect(play([]).answers).toHaveLength(goal);
        const won = play([0, goal]); // the last word missed too
        expect(hasWon(won)).toBe(true);
        expect(won.answers).toHaveLength(goal + 2);
        const right = won.answers.filter((a) => a.picked === a.right).map((a) => a.word.id);
        expect(new Set(right).size).toBe(goal);
        const lost = play([0, 1, 2]);
        expect(hasWon(lost)).toBe(false);
        expect(lost.answers).toHaveLength(3);
      }
    }
  });
  it("gives a life back every 10 right, never above three", () => {
    const start = startGame(vocab.slice(0, 20), vocab, {}, "english", seeded(1))!;
    const right = (game: Game, n: number) => {
      for (let i = 0; i < n; i++) game = answer(game, start.drop.right, 900);
      return game;
    };
    expect(livesLeft(right(start, 10))).toBe(3);
    let game = answer(answer(right(start, 4), null, 1500), null, 1500);
    expect(livesLeft(right(game, 5))).toBe(1);
    game = right(game, 6);
    expect(livesLeft(game)).toBe(2);
    expect(livesLeft(right(game, 30))).toBe(3);
    expect(earnedSince(right(start, 9), right(start, 10))).toBeNull(); // none lost
    const missed = right(answer(start, null, 1500), 9);
    expect(earnedSince(missed, right(missed, 1))).toEqual({ seconds: 0, life: true });
    // Known before it is answered, and gone after a miss, until the 20th.
    expect(prizeOf(missed)).toEqual({ seconds: 0, life: true });
    expect(prizeOf(answer(missed, null, 1500))).toBeNull();
    expect(livesLeft(right(answer(missed, null, 1500), 10))).toBe(1); // 19 right
    expect(livesLeft(right(answer(missed, null, 1500), 11))).toBe(2);
    expect(prizeOf(right(start, 9))).toBeNull(); // none lost
    expect(prizeOf(right(missed, 1))).toBeNull();
    // Won by the right answer only, and only until the next one.
    expect(prizeWon(missed)).toBeNull();
    expect(prizeWon(right(missed, 1))).toEqual({ seconds: 0, life: true });
    expect(prizeWon(answer(missed, null, 1500))).toBeNull();
    expect(prizeWon(right(missed, 2))).toBeNull();
    expect(prizeWon(start)).toBeNull();
  });
  it("loses a life for a wrong pick or a landed word only", () => {
    const start = startGame(vocab.slice(0, 20), vocab, {}, "english", seeded(1))!;
    let game = answer(start, start.drop.right, 900);
    expect(livesLeft(game)).toBe(3);
    game = answer(game, start.drop.choices.find((c) => c !== start.drop.right)!, 900);
    expect(livesLeft(game)).toBe(2);
    expect(livesLeft(answer(game, null, 8000))).toBe(1);
  });
});

describe("a round with a score to reach", () => {
  const mine = vocab.slice(0, 5);
  const others = vocab.slice(5, 60);

  it("has the given words among the first ten, in any order", () => {
    const places = new Set<number>();
    for (let seed = 1; seed <= 100; seed++) {
      const game = startRound(mine, others, 12, vocab, {}, "english", seeded(seed * 7919))!;
      const order = [game.drop.word, ...game.queue];
      expect(new Set(order).size).toBe(60);
      for (const w of mine) {
        expect(order.indexOf(w)).toBeLessThan(SOON);
        places.add(order.indexOf(w));
      }
    }
    expect(places.size).toBe(SOON);
  });

  it("has the other words in the order given", () => {
    const game = startRound(mine, others, 12, vocab, {}, "english", seeded(5))!;
    const rest = [game.drop.word, ...game.queue].filter((w) => !mine.includes(w));
    expect(new Set(rest.slice(0, 5))).toEqual(new Set(others.slice(0, 5)));
    expect(rest.slice(5)).toEqual(others.slice(5));
  });

  it("is won at the score, not at every word", () => {
    let game = startRound(mine, others, 10, vocab, {}, "english", seeded(3))!;
    for (let i = 1; i <= 10; i++) {
      game = answer(game, game.drop.right, 500);
      expect(hasWon(game)).toBe(i === 10);
      if (i < 10) game = nextDrop(game, seeded(i));
    }
    expect(isOver(game)).toBe(true);
  });

  it("asks for no more than there are words, and needs enough of them", () => {
    expect(startRound(mine, vocab.slice(5, 9), 10, vocab, {}, "english")!.goal).toBe(9);
    expect(startRound(mine, vocab.slice(5, 7), 10, vocab, {}, "english")).toBeNull();
  });
});
