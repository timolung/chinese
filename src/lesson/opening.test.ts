import { expect, it } from "vitest";
import { grade, MAX_EXERCISES, nextWord, startNextPart, startRun } from "./engine.ts";
import { beforeStory, gradeOpening, openingWord, openPart } from "./opening.ts";

const all = () => true;
function partTwo() {
  let run = startRun(["a", "b"]);
  while (nextWord(run)) run = grade(run, { outcome: "correct" }, all);
  return startNextPart(run);
}

it("resumes at the next card without changing legacy sentence stages", () => {
  const old = partTwo();
  expect(openingWord(old)).toBeUndefined();
  const saved = gradeOpening(openPart(old), "good", all);
  expect(saved.turn).toBe(old.turn + 1);
  expect(openingWord(JSON.parse(JSON.stringify(saved)))?.id).toBe("b");
  expect(saved.words[0].stage).toBe(old.words[0].stage);
});

it("offers two extra tries for Again, one for Hard, and a shorter path for Easy", () => {
  const run = openPart(partTwo());
  expect(gradeOpening(run, "again", all).opening).toEqual(["b", "a", "a"]);
  expect(gradeOpening(run, "hard", all).opening).toEqual(["b", "a"]);
  expect(gradeOpening(run, "good", all).opening).toEqual(["b"]);
  expect(gradeOpening(run, "easy", all).words[0].stage).toBe(3);
  expect(gradeOpening(run, "easy", () => false).words[0].stage).toBe(2);
});

it("opens the story with cards, counts misses, and always stops at the cap", () => {
  let run = partTwo();
  while (nextWord(run)) run = beforeStory(grade(run, { outcome: "correct" }, all));
  expect(run.opening).toEqual(["a", "b"]);
  while (openingWord(run)) {
    run = gradeOpening(run, "again", all);
    expect(run.turn).toBeLessThanOrEqual(2 * MAX_EXERCISES);
  }
  expect(run.words.every((w) => w.shown === 7 && w.misses === 3)).toBe(true);
});
