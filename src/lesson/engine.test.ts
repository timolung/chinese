import { describe, expect, it } from "vitest";
import {
  grade,
  MAX_EXERCISES,
  nextWord,
  progressOf,
  skipStage,
  STAGES,
  startRun,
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
const five = () => startRun(["a", "b", "c", "d", "e"]);
const word = (r: Run, id: string) => r.words.find((w) => w.id === id)!;
const stageOf = (r: Run, id: string): Stage | undefined => STAGES[word(r, id).stage];

// One-word run, so every outcome lands on "a".
function solo(outcomes: Outcome[], available = all): Run {
  return outcomes.reduce(
    (r, outcome) => grade(r, { outcome }, available),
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
        r = grade(r, { outcome }, all);
      }
      expect(new Set(seen).size).toBe(5);
    }
  });

  it("finishes a clean word in four exercises, one per stage", () => {
    let r = startRun(["a"]);
    const stages: Stage[] = [];
    while (nextWord(r)) {
      stages.push(STAGES[nextWord(r)!.stage]);
      r = grade(r, { outcome: "correct" }, all);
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
    expect(stageOf(solo([c, c, c, "miss"]), "a")).toBe("order");
  });

  it("never drops below flashcard", () => {
    expect(stageOf(solo([c, "miss", "miss", "miss"]), "a")).toBe("flash");
  });

  it("needs two correct in a row to climb back", () => {
    const missed = [c, c, c, "miss"] as Outcome[]; // now at order
    expect(stageOf(solo([...missed, c]), "a")).toBe("order");
    expect(stageOf(solo([...missed, c, c]), "a")).toBe("translate");
    // Back at translate, one correct answer finishes it.
    expect(word(solo([...missed, c, c, c]), "a").state).toBe("done");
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
    for (let i = 0; i < 5; i++) r = grade(r, { outcome: "correct" }, all);
    const hit = nextWord(r)!.id;
    const after = grade(r, { outcome: "miss" }, all);
    for (const w of r.words)
      if (w.id !== hit) expect(word(after, w.id)).toEqual(w);
    expect(stageOf(after, hit)).toBe("flash");
  });
});

describe("missing stages", () => {
  const noOrder: Available = (_, s) => s !== "order";
  it("are skipped going up and down", () => {
    expect(stageOf(solo(["correct", "correct"], noOrder), "a")).toBe("translate");
    expect(stageOf(solo(["correct", "correct", "miss"], noOrder), "a")).toBe("fill");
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
        r = grade(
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
  it("are kept oldest first, with repeats moved to the end", () => {
    let r = startRun(["a"]);
    for (const sentenceId of ["s1", "s2", "s1"])
      r = grade(r, { outcome: "partial", sentenceId }, all);
    expect(word(r, "a").used).toEqual(["s2", "s1"]);
  });
});
