import { describe, expect, it } from "vitest";
import {
  atStory,
  grade,
  MAX_TRIES,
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
import { gradeOpening, openingWord, openNextPart } from "./opening.ts";
import { REVIEW_PART } from "./parts.ts";

// Small seeded RNG (LCG).
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

const all: Available = () => true;
// Grade, going straight on when a part ends, as far as part 4.
function step(...args: Parameters<typeof grade>): Run {
  let r = grade(...args);
  while (!nextWord(r) && (r.part ?? 0) < REVIEW_PART) r = startNextPart(r);
  return r;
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

  it("counts two Hard flashcards as one correct", () => {
    expect(stageOf(solo(["partial"]), "a")).toBe("flash");
    expect(stageOf(solo(["partial", "partial"]), "a")).toBe("fill");
  });
});

describe("falling back", () => {
  const c = "correct";
  it("shows the flashcard after a wrong sentence, then the same kind of exercise again", () => {
    expect(stageOf(solo([c, "miss"]), "a")).toBe("flash");
    expect(stageOf(solo([c, "miss", c]), "a")).toBe("fill");
    expect(stageOf(solo([c, c, "miss"]), "a")).toBe("flash");
    expect(stageOf(solo([c, c, "miss", c]), "a")).toBe("order");
    expect(stageOf(solo([c, c, c, "miss", c]), "a")).toBe("translate");
    // Never further back, however often it goes wrong.
    expect(stageOf(solo([c, c, c, "miss", "miss", c, "miss", c]), "a")).toBe("translate");
    expect(word(solo([c, c, c, "miss", c, c]), "a")).toMatchObject({ state: "done", misses: 1, translateMisses: 1 });
  });

  it("asks the same again after a close one, without the flashcard", () => {
    expect(stageOf(solo([c, c, c, "partial"]), "a")).toBe("translate");
    expect(word(solo([c, c, c, "partial"]), "a").misses).toBe(0);
  });

  it("goes on with the exercise that was missed if the part ends before", () => {
    const r = startNextPart(startNextPart(solo([c, c, "miss"])));
    expect(stageOf(r, "a")).toBe("order");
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
    expect(stageOf(play(["miss", "miss", c, c]), "a")).toBe("fill");
    expect(stageOf(play(["miss", "miss", c, c, c]), "a")).toBe("order");
  });

  it("needs one if it has no other sentence, like a word that was known", () => {
    expect(stageOf(play(["miss", c, c], false), "a")).toBe("order");
    expect(stageOf(play([c, c]), "a")).toBe("order");
    expect(stageOf(play(["partial", "partial", c]), "a")).toBe("order");
  });

  it("tries a missed second one again instead of going back", () => {
    const missed = play(["miss", c, c, "miss"]);
    expect(word(missed, "a").misses).toBe(1);
    expect(stageOf(missed, "a")).toBe("fill");
    expect(stageOf(step(missed, { outcome: c, another: true }, all), "a")).toBe("order");
  });

  it("goes back after missing the first one, and then needs only one", () => {
    expect(stageOf(play(["miss", c, "miss"]), "a")).toBe("flash");
    expect(stageOf(play(["miss", c, "miss", c]), "a")).toBe("fill");
    expect(stageOf(play(["miss", c, "miss", c, c]), "a")).toBe("order");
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
  const PER_PART = 40;
  it.each([0, 0.2, 0.4])("always end, with %d of the sentences missed", (missed) => {
    for (let seed = 1; seed <= 1000; seed++) {
      const rng = seeded(seed);
      const available: Available = (id, s) =>
        s === "flash" || (id.charCodeAt(0) * 7 + STAGES.indexOf(s) + seed) % 5 > 0;
      let r = five();
      let shown = 1; // the part in the header
      let bar = 0;
      const check = () => {
        expect(partNumber(r)).toBeGreaterThanOrEqual(shown);
        shown = partNumber(r);
      };
      while ((r.part ?? 0) < REVIEW_PART) {
        const before = r.turn;
        while (openingWord(r)) r = gradeOpening(r, rng() < missed ? "again" : "good");
        const recent: string[] = [];
        for (let w = nextWord(r); w; w = nextWord(r)) {
          expect(w.stage === 0 || available(w.id, STAGES[w.stage])).toBe(true);
          if (w.last >= 0 && recent.at(-1) === w.id)
            expect(r.words.filter((x) => x.state === "active" && x.stage < 2 + (r.part ?? 0) && x.tries !== MAX_TRIES)).toHaveLength(1);
          recent.push(w.id);
          const x = rng();
          r = grade(r, { outcome: x < missed ? "miss" : x < missed * 1.3 ? "partial" : "correct" }, available);
          check();
        }
        expect(r.turn - before).toBeLessThanOrEqual(PER_PART);
        expect(progressOf(r)).toBeGreaterThanOrEqual(bar);
        bar = progressOf(r);
        r = openNextPart(r);
        check();
      }
      expect(r.words.some((w) => w.state === "active")).toBe(false);
    }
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

  it("stop after fill-in, after building, then after translating", () => {
    let r = five();
    for (const [i, turns] of [10, 15, 20].entries()) {
      expect(partNumber(r)).toBe(i + 1);
      r = play(r, () => "correct");
      expect(r.turn).toBe(turns);
      expect(wordsThrough(r)).toBe(5);
      expect(progressOf(r)).toBeCloseTo((i + 1) / PARTS);
      expect(partNumber(r)).toBe(i + 2); // at the stop, the next one
      r = startNextPart(r);
      expect(partNumber(r)).toBe(i + 2);
    }
    expect(atStory(r)).toBe(false);
    expect(atStory(startNextPart(r))).toBe(true);
    expect(progressOf(startNextPart(r))).toBeCloseTo(0.8);
  });

  it("practise a word put back without going back themselves", () => {
    let r = startNextPart(play(startNextPart(play(five(), () => "correct")), () => "correct"));
    const missed = nextWord(r)!.id;
    r = grade(r, { outcome: "miss" }, all);
    expect(stageOf(r, missed)).toBe("flash");
    expect(partNumber(r)).toBe(3);
    r = play(r, () => "correct");
    expect(word(r, missed).state).toBe("done");
    expect(partNumber(r)).toBe(4);
  });

  it("let a word that won't stick rest until the next one", () => {
    let r = play(five(), (id) => (id === "c" ? "miss" : "correct"));
    expect(wordsThrough(r)).toBe(4);
    expect(word(r, "c")).toMatchObject({ state: "active", stuck: true, tries: MAX_TRIES });
    r = startNextPart(r);
    expect(word(r, "c").tries).toBe(0);
    r = play(r, () => "correct");
    expect(wordsThrough(r)).toBe(5);
    expect(word(r, "c").stuck).toBe(true); // still listed in the recap
  });

  it("leave a word that never sticks behind after the last of them", () => {
    const r = solo(Array(3 * MAX_TRIES).fill("miss"));
    expect(word(r, "a")).toMatchObject({ state: "aside", stuck: true });
    expect(nextWord(r)).toBeNull();
    expect(partNumber(r)).toBe(4);
  });
});
