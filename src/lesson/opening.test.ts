import { expect, it } from "vitest";
import { grade, MAX_TRIES, nextWord, startRun, type Run } from "./engine.ts";
import { gradeOpening, openingWord, openNextPart } from "./opening.ts";

const all = () => true;
const play = (run: Run): Run => {
  while (nextWord(run)) run = grade(run, { outcome: "correct" }, all);
  return run;
};
const partTwo = () => openNextPart(play(startRun(["a", "b"])));

it("starts parts 2 and 3 with a card for each word, and nothing after them", () => {
  let run = partTwo();
  for (const part of [1, 2]) {
    expect(run).toMatchObject({ part, opening: ["a", "b"] });
    while (openingWord(run)) run = gradeOpening(run, "good");
    run = openNextPart(play(run));
  }
  expect(run.part).toBe(3);
  expect(openingWord(run)).toBeUndefined();
});

it("resumes at the next card, without moving the words", () => {
  const run = partTwo();
  const saved = gradeOpening(run, "good");
  expect(saved.turn).toBe(run.turn + 1);
  expect(openingWord(JSON.parse(JSON.stringify(saved)))?.id).toBe("b");
  expect(saved.words[0].stage).toBe(run.words[0].stage);
});

it("offers two extra tries for Again and one for Hard; Easy skips no sentence", () => {
  const run = partTwo();
  expect(gradeOpening(run, "again").opening).toEqual(["b", "a", "a"]);
  expect(gradeOpening(run, "hard").opening).toEqual(["b", "a"]);
  expect(gradeOpening(run, "good").opening).toEqual(["b"]);
  expect(gradeOpening(run, "easy").words[0].stage).toBe(run.words[0].stage);
});

it("leaves tries for the sentences however the cards go", () => {
  let run = partTwo();
  while (openingWord(run)) run = gradeOpening(run, "again");
  for (const w of run.words) {
    expect(w.misses).toBe(3);
    expect(MAX_TRIES - w.tries!).toBe(5);
  }
});
