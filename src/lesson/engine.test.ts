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
  const other = (outcomes: Outcome[], another = true) =>
    outcomes.reduce(
      (r, outcome, i) => step(r, { outcome, another, redo: STAGES[nextWord(r)!.stage] === "flash" ? undefined : { kind: "sentence", id: "a", sentence: `s${i}`, type: "fill" } }, all),
      startRun(["a"]),
    );
  const at = (...args: Parameters<typeof other>) => stageOf(other(...args), "a");

  it("shows the flashcard after a wrong fill-in, then one other sentence", () => {
    expect(at([c, "miss"])).toBe("flash");
    expect(at([c, "miss", "miss"])).toBe("flash"); // until it is known
    expect(at([c, "miss", c])).toBe("fill");
    expect(at([c, "miss", c, c])).toBe("order");
    expect(at([c, "miss", c, "miss"])).toBe("order"); // no third one
    expect(at([c, "miss", c], false)).toBe("order"); // there is no other
  });

  it("asks one other sentence after a wrong one to build, without the flashcard", () => {
    expect(at([c, c, "miss"])).toBe("order");
    expect(at([c, c, "miss", c])).toBe("translate");
    expect(at([c, c, "miss", "miss"])).toBe("translate");
    expect(at([c, c, "miss"], false)).toBe("translate");
  });

  it("asks nothing extra after a translation, or a close one", () => {
    for (const outcome of ["miss", "partial"] as const)
      expect(word(other([c, c, c, outcome]), "a")).toMatchObject({ state: "done", translateOff: true });
    expect(word(other([c, c, c, "miss"]), "a")).toMatchObject({ misses: 1, translateMisses: 1 });
    expect(at([c, "partial"])).toBe("order");
  });

  it("keeps each sentence that wasn't right for the end of the part", () => {
    const run = [c, "miss", c, "miss"].reduce(
      (r, outcome, i) => grade(r, { outcome: outcome as Outcome, another: true, redo: { kind: "grammar", sentence: `s${i}` } }, all),
      startRun(["a"]),
    );
    expect(nextWord(run)).toBeNull();
    expect(run.redo!.map((r) => "sentence" in r && r.sentence)).toEqual(["s1", "s3"]);
  });

  it("brings a missed flashcard back after the other flashcards, before any sentence", () => {
    let r = five();
    const asked: string[] = [];
    for (let i = 0; i < 7; i++) {
      const w = nextWord(r)!;
      expect(STAGES[w.stage]).toBe("flash");
      asked.push(w.id);
      r = grade(r, { outcome: w.id === "b" && i < 6 ? "miss" : c }, all);
    }
    expect(asked).toEqual(["a", "b", "c", "d", "e", "b", "b"]);
    expect(STAGES[nextWord(r)!.stage]).toBe("fill");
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

  it("gets the flashcard and one more after missing either", () => {
    for (const before of [["miss", c], ["miss", c, c]] as Outcome[][]) {
      expect(stageOf(play([...before, "miss"]), "a")).toBe("flash");
      expect(stageOf(play([...before, "miss", c]), "a")).toBe("fill");
      expect(stageOf(play([...before, "miss", c, c]), "a")).toBe("order");
    }
  });
});

describe("missing stages", () => {
  const noFill: Available = (_, s) => s !== "fill";
  it("are skipped going up and down", () => {
    expect(stageOf(solo(["correct"], noFill), "a")).toBe("order");
    expect(stageOf(solo(["correct", "miss"], noFill), "a")).toBe("translate");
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
  const PER_PART = 60;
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
            expect(r.words.filter((x) => x.state === "active" && x.stage < (w.stage ? 2 + (r.part ?? 0) : 1))).toHaveLength(1);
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

  it("practise a missed word without going back themselves", () => {
    let r = startNextPart(play(five(), () => "correct"));
    const missed = nextWord(r)!.id;
    r = grade(r, { outcome: "miss", another: true }, all);
    expect(stageOf(r, missed)).toBe("order");
    expect(partNumber(r)).toBe(2);
    r = play(r, () => "correct");
    expect(stageOf(r, missed)).toBe("translate");
    expect(partNumber(r)).toBe(3);
  });

  it("go on until each word is known, however long it takes", () => {
    let r = startRun(["a"]);
    for (let i = 0; i < 2 * MAX_TRIES; i++) r = grade(r, { outcome: "miss" }, all);
    expect(stageOf(r, "a")).toBe("flash");
    expect(word(r, "a").stuck).toBe(true); // listed in the recap
    expect(wordsThrough(play(r, () => "correct"))).toBe(1);
  });
});
