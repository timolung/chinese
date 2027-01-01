import { expect, it } from "vitest";
import { atStory, grade, nextWord, progressOf, startRun, type Run } from "./engine.ts";
import { gradeOpening, isRecall, openingWord, openNextPart } from "./opening.ts";
import { missed, redone } from "./redo.ts";

const all = () => true;
const play = (run: Run): Run => {
  while (nextWord(run)) run = grade(run, { outcome: "correct" }, all);
  return run;
};
const partThree = () => openNextPart(play(openNextPart(play(startRun(["a", "b"])))));

it("starts parts 3 and 5 with a card for each word, the English on the front, and part 2 with its sentences", () => {
  let run = openNextPart(play(startRun(["a", "b"])));
  for (const [part, cards] of [[1, false], [2, true], [3, false], [4, true]] as const) {
    expect(run.part).toBe(part);
    if (!cards) expect(openingWord(run)).toBeUndefined(); // part 4 has those of other words
    else {
      expect(run.opening).toEqual(["a", "b"]);
      while (openingWord(run)) {
        expect(isRecall(run)).toBe(true);
        run = gradeOpening(run, "good");
      }
    }
    if (part < 4) run = openNextPart(play(run));
  }
  expect(atStory(run)).toBe(true);
  expect(isRecall(run)).toBe(false);
});

it("moves the bar on with the cards before the story", () => {
  let run: Run = { ...partThree(), part: 4 };
  const bar = [progressOf(run)];
  while (openingWord(run)) bar.push(progressOf((run = gradeOpening(run, "good"))));
  expect(bar[0]).toBe(0);
  expect(bar).toEqual(bar.toSorted((a, b) => a - b));
  expect(new Set(bar).size).toBe(3);
  expect(bar.at(-1)).toBeLessThan(1);
});

it("resumes at the next card, without moving the words", () => {
  const run = partThree();
  const saved = gradeOpening(run, "good");
  expect(saved.turn).toBe(run.turn + 1);
  expect(openingWord(JSON.parse(JSON.stringify(saved)))?.id).toBe("b");
  expect(saved.words[0].stage).toBe(run.words[0].stage);
});

it("offers two extra tries for Again and one for Hard; Easy skips no sentence", () => {
  const run = partThree();
  expect(gradeOpening(run, "again").opening).toEqual(["b", "a", "a"]);
  expect(gradeOpening(run, "hard").opening).toEqual(["b", "a"]);
  expect(gradeOpening(run, "good").opening).toEqual(["b"]);
  expect(gradeOpening(run, "easy").words[0].stage).toBe(run.words[0].stage);
});

it("asks a card again until it is known", () => {
  let run = partThree();
  for (let i = 0; i < 20; i++) run = gradeOpening(run, "again");
  expect(new Set(run.opening)).toEqual(new Set(["a", "b"]));
  while (openingWord(run)) run = gradeOpening(run, "good");
  expect(nextWord(run)).not.toBeNull();
});

it("fills the bar over the part, its cards too, and makes it longer by what was missed", () => {
  const start = partThree();
  expect(progressOf(start)).toBe(0);
  let run = gradeOpening(start, "good");
  expect(progressOf(run)).toBe(1 / 4); // two cards and two translations
  while (openingWord(run)) run = gradeOpening(run, "good");
  const before = progressOf(run);
  run = missed(run, { kind: "card", id: "x" });
  expect(progressOf(run)).toBeLessThan(before);
  run = play(run);
  expect(progressOf(run)).toBe(4 / 5);
  expect(progressOf(redone(run, run.redo![0], "right"))).toBe(1);
});

it("finishes the cards of a part 2 begun when it still had them", () => {
  let run: Run = { ...openNextPart(play(startRun(["a", "b"]))), opening: ["a", "b"], firstPass: 2 };
  expect(isRecall(run)).toBe(false);
  while (openingWord(run)) run = gradeOpening(run, "good");
  expect(progressOf(run)).toBe(1 / 2);
  expect(progressOf(play(run))).toBe(1);
});
