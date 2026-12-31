import { describe, expect, it } from "vitest";
import { grade, nextWord, startNextPart, startRun, type Outcome, type Run } from "./engine.ts";
import { resultsOf } from "./lessonResults.ts";
import { addCard, addReview, cardDue, MAX_CARDS, MAX_REVIEWS, reviewDue } from "./mixedReview.ts";

function play(run: Run, outcome: (turn: number) => Outcome, tag = "r"): { run: Run; log: string } {
  let log = "";
  while (nextWord(run) || (run.part ?? 0) < 2) {
    if (!nextWord(run)) run = startNextPart(run);
    const review = reviewDue(run);
    log += review ? "R" : "w";
    run = review
      ? addReview(run, tag + log.length)
      : grade(run, { outcome: outcome(run.turn) }, () => true);
  }
  return { run, log };
}

describe("reviews mixed into a lesson", () => {
  it("come at uneven gaps of one to three once all words are introduced", () => {
    const gaps = [0, 0, 0, 0];
    let reviews = 0;
    for (let lesson = 0; lesson < 300; lesson++) {
      const words = [..."abcde"].map((c) => `${c}-${lesson}`);
      const { run, log } = play(startRun(words), () => "correct", `${lesson}-`);
      expect(log.slice(0, 5)).toBe("wwwww");
      expect(log).not.toContain("RR");
      expect(run.turn).toBe(20);
      reviews += run.reviews!.length;
      for (const g of log.slice(5).split("R").slice(0, -1)) gaps[g.length]++;
    }
    const total = gaps[1] + gaps[2] + gaps[3];
    for (const g of [1, 2, 3]) expect(gaps[g] / total).toBeGreaterThan(0.25);
    expect(reviews / 300).toBeGreaterThan(6);
    expect(reviews / 300).toBeLessThan(8);
  });

  it("stop at the limit in a lesson full of misses", () => {
    const { run } = play(startRun([..."abcde"]), (turn) => (turn < 40 ? "miss" : "correct"));
    expect(run.reviews).toHaveLength(MAX_REVIEWS);
  });

  it("don't bunch up in a lesson saved before they existed", () => {
    let run = startRun([..."abcde"]);
    for (let i = 0; i < 9; i++) run = grade(run, { outcome: "correct" }, () => true);
    expect(reviewDue(run)).toBe(true);
    expect(reviewDue(addReview(run, "r"))).toBe(false);
  });
});

describe("flashcards mixed into a lesson", () => {
  // c: lesson flashcard, w: other lesson exercise, X: extra flashcard, R: sentence.
  const log = (outcome: (turn: number) => Outcome) => {
    let run = startRun([..."abcde"]);
    let out = "";
    while (nextWord(run) || (run.part ?? 0) < 2) {
      const next = nextWord(run);
      if (!next) run = startNextPart(run);
      else if (cardDue(run)) (out += "X"), (run = addCard(run, `x${out.length}`, "correct"));
      else if (reviewDue(run)) (out += "R"), (run = addReview(run, `r${out.length}`));
      else (out += next.stage === 0 ? "c" : "w"), (run = grade(run, { outcome: outcome(run.turn) }, () => true));
    }
    return { out, run };
  };

  it("come after every two when the words are known", () => {
    const { out } = log(() => "correct");
    expect(out.slice(0, 7)).toBe("ccXccXc");
    expect(out.match(/X/g)).toHaveLength(2);
  });

  it("go on while new words are repeated, never two extras in a row", () => {
    const { out, run } = log((turn) => (turn < 5 ? "miss" : "correct"));
    expect(out.match(/X/g)!.length).toBeGreaterThan(2);
    expect(out).not.toMatch(/[XR]{2}/);
    expect(resultsOf(run).exercises).toBe(out.length);
  });

  it("stop at the limit in a lesson full of misses", () => {
    expect(log((turn) => (turn < 40 ? "miss" : "correct")).run.cards).toHaveLength(MAX_CARDS);
  });
});
