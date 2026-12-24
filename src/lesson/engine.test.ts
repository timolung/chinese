import { describe, expect, it } from "vitest";
import {
  exercisesDone,
  grade,
  MAX_EXERCISES,
  nextWord,
  partNumber,
  PARTS,
  progressOf,
  skipStage,
  STAGES,
  startNextPart,
  startRun,
  wordsThrough,
  type Available,
  type Outcome,
  type Run,
  type Stage,
} from "./engine.ts";

// Small seeded RNG (LCG).
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

const all: Available = () => true;
// Grade, going straight on when a part ends.
function step(...args: Parameters<typeof grade>): Run {
  const r = grade(...args);
  return nextWord(r) || exercisesDone(r) ? r : startNextPart(r);
}
const five = () => startRun(["a", "b", "c", "d", "e"]);
const word = (r: Run, id: string) => r.words.find((w) => w.id === id)!;
const stageOf = (r: Run, id: string): Stage | undefined => STAGES[word(r, id).stage];

// One-word run, so every outcome lands on "a".
function solo(outcomes: Outcome[], available = all): Run {
  return outcomes.reduce(
    (r, outcome) => step(r, { outcome }, available),
    startRun(["a"]),
  );
}

describe("climbing", () => {
  it("opens with a flashcard for every word, however they go", () => {
    for (const outcome of ["correct", "partial", "miss"] as const) {
      let r = five();
      const seen: string[] = [];
      for (let i = 0; i < 5; i++) {
        const w = nextWord(r)!;
        expect(STAGES[w.stage]).toBe("flash");
        seen.push(w.id);
        r = step(r, { outcome }, all);
      }
      expect(new Set(seen).size).toBe(5);
    }
  });

  it("finishes a clean word in four exercises, one per stage", () => {
    let r = startRun(["a"]);
    const stages: Stage[] = [];
    while (nextWord(r)) {
      stages.push(STAGES[nextWord(r)!.stage]);
      r = step(r, { outcome: "correct" }, all);
    }
    expect(stages).toEqual(["flash", "fill", "order", "translate"]);
    expect(word(r, "a").state).toBe("done");
  });

  it("counts two partial answers as one correct", () => {
    expect(stageOf(solo(["correct", "partial"]), "a")).toBe("fill");
    expect(stageOf(solo(["correct", "partial", "partial"]), "a")).toBe("order");
  });
});

describe("falling back", () => {
  const c = "correct";
  it("drops one stage on a miss", () => {
    expect(stageOf(solo([c, "miss"]), "a")).toBe("flash");
    expect(stageOf(solo([c, c, "miss"]), "a")).toBe("fill");
  });

  it("stays on a missed translation, which then needs two correct", () => {
    const missed = [c, c, c, "miss"] as Outcome[];
    expect(stageOf(solo(missed), "a")).toBe("translate");
    expect(word(solo([...missed, c]), "a").state).toBe("active");
    expect(word(solo([...missed, c, c]), "a")).toMatchObject({
      state: "done",
      misses: 1,
      translateMisses: 1,
    });
    // Another miss starts the count over.
    expect(word(solo([...missed, c, "miss", c]), "a").state).toBe("active");
    expect(word(solo([...missed, c, "miss", c, c]), "a").state).toBe("done");
  });

  it("never drops below flashcard", () => {
    expect(stageOf(solo([c, "miss", "miss", "miss"]), "a")).toBe("flash");
  });

  it("needs two correct in a row to climb back", () => {
    const missed = [c, c, "miss"] as Outcome[]; // now at fill
    expect(stageOf(solo([...missed, c]), "a")).toBe("fill");
    expect(stageOf(solo([...missed, c, c]), "a")).toBe("order");
    // Back at order, one correct answer is enough.
    expect(stageOf(solo([...missed, c, c, c]), "a")).toBe("translate");
  });

  it("starts the count over when a miss interrupts it", () => {
    const r = solo([c, c, "miss", c, "miss"]); // order → fill → flash
    expect(stageOf(r, "a")).toBe("flash");
    const r2 = solo([c, c, "miss", c, "miss", c, c]);
    expect(stageOf(r2, "a")).toBe("fill");
    // fill is still below the stage first missed, so it needs two again.
    expect(stageOf(solo([c, c, "miss", c, "miss", c, c, c]), "a")).toBe("fill");
  });

  it("needs two correct flashcards after missing one", () => {
    expect(stageOf(solo(["miss", "miss", c]), "a")).toBe("flash");
    expect(stageOf(solo(["miss", "miss", c, c]), "a")).toBe("fill");
  });

  it("does not hold the first flashcard against a word", () => {
    const r = solo(["miss", c]);
    expect(stageOf(r, "a")).toBe("fill");
    expect(word(r, "a").misses).toBe(0);
  });

  it("leaves the other words alone", () => {
    let r = five();
    for (let i = 0; i < 5; i++) r = step(r, { outcome: "correct" }, all);
    const hit = nextWord(r)!.id;
    const after = step(r, { outcome: "miss" }, all);
    for (const w of r.words)
      if (w.id !== hit) expect(word(after, w.id)).toEqual(w);
    expect(stageOf(after, hit)).toBe("flash");
  });
});

describe("a word not known on its first flashcard", () => {
  const c = "correct";
  // One word that has another sentence to fill in, unless told otherwise.
  const play = (outcomes: Outcome[], another = true) =>
    outcomes.reduce((r, outcome) => step(r, { outcome, another }, all), startRun(["a"]));

  it("needs two fill-ins, on different sentences", () => {
    expect(stageOf(play(["miss", c, c]), "a")).toBe("fill");
    expect(stageOf(play(["miss", c, c, c]), "a")).toBe("order");
    expect(word(play(["miss", c, c, c, c, c]), "a")).toMatchObject({ state: "done", misses: 0 });
    // Still new when the flashcard takes a few more goes.
    expect(stageOf(play(["miss", "miss", c, c, c]), "a")).toBe("fill");
  });

  it("needs one if it has no other sentence, like a word that was known", () => {
    expect(stageOf(play(["miss", c, c], false), "a")).toBe("order");
    expect(stageOf(play([c, c]), "a")).toBe("order");
    expect(stageOf(play(["partial", c, c]), "a")).toBe("order");
  });

  it("tries a missed second one again instead of going back", () => {
    const missed = play(["miss", c, c, "miss"]);
    expect(word(missed, "a").misses).toBe(1);
    expect(stageOf(missed, "a")).toBe("fill");
    expect(stageOf(step(missed, { outcome: c, another: true }, all), "a")).toBe("order");
  });

  it("goes back after missing the first one, and then needs only one", () => {
    expect(stageOf(play(["miss", c, "miss"]), "a")).toBe("flash");
    expect(stageOf(play(["miss", c, "miss", c, c]), "a")).toBe("fill");
    expect(stageOf(play(["miss", c, "miss", c, c, c]), "a")).toBe("order");
  });
});

describe("missing stages", () => {
  const noFill: Available = (_, s) => s !== "fill";
  it("are skipped going up and down", () => {
    expect(stageOf(solo(["correct"], noFill), "a")).toBe("order");
    expect(stageOf(solo(["correct", "miss"], noFill), "a")).toBe("flash");
  });
  it("leave a flashcard-only word done after its flashcard", () => {
    const r = solo(["correct"], (_, s) => s === "flash");
    expect(word(r, "a").state).toBe("done");
  });
  it("can be skipped mid-run without using up an exercise", () => {
    const r = skipStage(solo(["correct"]), all);
    expect(stageOf(r, "a")).toBe("order");
    expect(word(r, "a").shown).toBe(1);
  });
});

describe("whole lessons", () => {
  it("always end, keep words spaced, and never exceed the limit", () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const rng = seeded(seed);
      const p = rng(); // this learner's chance of a right answer
      const available: Available = (id, s) =>
        s === "flash" || (id.charCodeAt(0) * 7 + STAGES.indexOf(s) + seed) % 5 > 0;
      let r = five();
      const order: string[] = [];
      while (nextWord(r)) {
        const w = nextWord(r)!;
        const active = r.words.filter((x) => x.state === "active").length;
        const recent = order.slice(-Math.min(2, active - 1) || order.length);
        if (active > 1) expect(recent).not.toContain(w.id);
        expect(w.stage === 0 || available(w.id, STAGES[w.stage])).toBe(true);
        order.push(w.id);
        const x = rng();
        r = step(
          r,
          { outcome: x < p ? "correct" : x < p + 0.1 ? "partial" : "miss" },
          available,
        );
        expect(order.length).toBeLessThanOrEqual(5 * MAX_EXERCISES);
      }
      expect(progressOf(r)).toBe(1);
      for (const w of r.words) expect(w.shown).toBeLessThanOrEqual(MAX_EXERCISES);
    }
  });

  it("sets aside a word that never sticks", () => {
    const r = solo(Array(MAX_EXERCISES).fill("miss"));
    expect(word(r, "a").state).toBe("aside");
    expect(nextWord(r)).toBeNull();
  });
});

describe("sentences used", () => {
  it("are tried once more after a miss, then left", () => {
    let r = solo(["correct"]);
    const answer = (outcome: Outcome, sentenceId?: string) => {
      r = step(r, { outcome, sentenceId }, all);
      return word(r, "a").retry;
    };
    expect(answer("miss", "s1")).toBe("s1"); // back to the flashcard
    expect(answer("correct")).toBe("s1");
    expect(answer("correct")).toBe("s1");
    expect(answer("miss", "s1")).toBeUndefined();
    expect(answer("miss", "s2")).toBe("s2");
    expect(answer("correct", "s2")).toBeUndefined();
  });

  it("are kept oldest first, with repeats moved to the end", () => {
    let r = startRun(["a"]);
    for (const sentenceId of ["s1", "s2", "s1"])
      r = step(r, { outcome: "partial", sentenceId }, all);
    expect(word(r, "a").used).toEqual(["s2", "s1"]);
  });
});

describe("parts", () => {
  const play = (r: Run, outcome: (id: string) => Outcome): Run => {
    while (nextWord(r)) r = grade(r, { outcome: outcome(nextWord(r)!.id) }, all);
    return r;
  };

  it("stop after fill-in, then after the last exercise, before the story", () => {
    let r = five();
    expect(partNumber(r)).toBe(1);
    r = play(r, () => "correct");
    expect(r.turn).toBe(10);
    expect(wordsThrough(r)).toBe(5);
    expect(exercisesDone(r)).toBe(false);
    expect(partNumber(r)).toBe(2);
    r = startNextPart(r);
    expect(partNumber(r)).toBe(2);
    expect(wordsThrough(r)).toBe(0);
    r = play(r, () => "correct");
    expect(r.turn).toBe(20);
    expect(exercisesDone(r)).toBe(true);
    expect(partNumber(r)).toBe(PARTS);
  });

  it("carry a word that keeps missing into the next one, where it goes first", () => {
    let r = play(five(), (id) => (id === "c" ? "miss" : "correct"));
    expect(wordsThrough(r)).toBe(4);
    expect(word(r, "c").state).toBe("active");
    r = startNextPart(r);
    const next: string[] = [];
    for (let i = 0; i < 3; i++) {
      next.push(nextWord(r)!.id);
      r = grade(r, { outcome: "correct" }, all);
    }
    expect(next).toContain("c");
    expect(next[0]).not.toBe("c"); // it was only just shown
  });

  it("fit a lesson saved before there were any", () => {
    const { part: _, ...old } = five();
    const ahead: Run = { ...old, turn: 12, words: old.words.map((w, i) => ({ ...w, stage: 2, last: 7 + i, shown: 2 })) };
    expect(nextWord(ahead)).toBeNull();
    expect(partNumber(ahead)).toBe(2);
    expect(exercisesDone(play(startNextPart(ahead), () => "correct"))).toBe(true);
  });
});
