import { expect, it } from "vitest";
import { atStory, grade, nextWord, progressOf, startRun, type Run } from "./engine.ts";
import { gradeOpening, isRecall, openingWord, openNextPart } from "./opening.ts";

const all = () => true;
const play = (run: Run): Run => {
  while (nextWord(run)) run = grade(run, { outcome: "correct" }, all);
  return run;
};
const partTwo = () => openNextPart(play(startRun(["a", "b"])));

it("starts parts 2, 3 and 5 with a card for each word, with the English on the front in 3 and 5", () => {
  let run = partTwo();
  for (const [part, recall] of [[1, false], [2, true], [3, null], [4, true]] as const) {
    expect(run.part).toBe(part);
    if (recall === null) expect(openingWord(run)).toBeUndefined(); // it has those of other words
    else {
      expect(run.opening).toEqual(["a", "b"]);
      while (openingWord(run)) {
        expect(isRecall(run)).toBe(recall);
        run = gradeOpening(run, "good");
      }
    }
    if (part < 4) run = openNextPart(play(run));
  }
  expect(atStory(run)).toBe(true);
  expect(isRecall(run)).toBe(false);
});

it("moves the bar on with the cards before the story", () => {
  let run: Run = { ...partTwo(), part: 4 };
  const bar = [progressOf(run)];
  while (openingWord(run)) bar.push(progressOf((run = gradeOpening(run, "good"))));
  expect(bar[0]).toBeCloseTo(0.8);
  expect(bar).toEqual(bar.toSorted((a, b) => a - b));
  expect(new Set(bar).size).toBe(3);
  expect(bar.at(-1)).toBeLessThan(1);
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

it("asks a card again until it is known", () => {
  let run = partTwo();
  for (let i = 0; i < 20; i++) run = gradeOpening(run, "again");
  expect(new Set(run.opening)).toEqual(new Set(["a", "b"]));
  while (openingWord(run)) run = gradeOpening(run, "good");
  expect(nextWord(run)).not.toBeNull();
});
