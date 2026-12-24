import { describe, expect, it } from "vitest";
import { exercisesDone, grade, nextWord, startNextPart, startRun, type Outcome, type Run } from "./engine.ts";
import { addReview, MAX_REVIEWS, reviewDue } from "./mixedReview.ts";

function play(run: Run, outcome: (turn: number) => Outcome, tag = "r"): { run: Run; log: string } {
  let log = "";
  while (!exercisesDone(run)) {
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
    const { run } = play(startRun([..."abcde"]), () => "miss");
    expect(run.reviews).toHaveLength(MAX_REVIEWS);
  });

  it("don't bunch up in a lesson saved before they existed", () => {
    let run = startRun([..."abcde"]);
    for (let i = 0; i < 9; i++) run = grade(run, { outcome: "correct" }, () => true);
    expect(reviewDue(run)).toBe(true);
    expect(reviewDue(addReview(run, "r"))).toBe(false);
  });
});
