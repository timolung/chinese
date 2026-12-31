import { expect, it } from "vitest";
import type { Vocab } from "../data/types.ts";
import { applyRating } from "../review/sm2.ts";
import { atStop, atStory, grade, nextWord, STAGES, type Run } from "./engine.ts";
import { gradeOpening, openingWord } from "./opening.ts";
import { isReplay, lessonOf, replayId, replayRun } from "./replay.ts";

const LESSON = "lesson:a,b";
const vocab = ["a", "b", "c", "d"].map((id) => ({ id, simplified: id }) as Vocab);
const progress = Object.fromEntries(["c", "d"].map((id) => [id, applyRating(null, id, "good")]));
const begin = (part: number) => replayRun(LESSON, part, undefined, vocab, progress);

// Every exercise until the part is over, all answered right.
function play(run: Run): { run: Run; asked: Set<string> } {
  const asked = new Set<string>();
  for (let i = 0; i < 50; i++) {
    if (openingWord(run)) run = gradeOpening(run, "good");
    else {
      const word = nextWord(run);
      if (!word) break;
      asked.add(STAGES[word.stage]);
      run = grade(run, { outcome: "correct" }, () => true);
    }
  }
  return { run, asked };
}

it("its id leads back to the lesson", () => {
  expect(lessonOf(replayId(LESSON, 2))).toBe(LESSON);
  expect(lessonOf(LESSON)).toBe(LESSON);
  expect([replayId(LESSON, 2), LESSON].map(isReplay)).toEqual([true, false]);
});

it.each([
  [0, ["flash", "fill"]],
  [1, ["order"]],
  [2, ["translate"]],
])("part %i asks only its own exercises and then stops", (part, stages) => {
  const { run, asked } = play(begin(part));
  expect([...asked]).toEqual(stages);
  expect(run.part ?? 0).toBe(part);
  expect(atStop(run)).toBe(true);
});

it("part 4 has the cards of other words, and part 5 is the story", () => {
  expect(begin(3).partFour?.left.toSorted()).toEqual(["c", "d"]);
  expect(atStory(begin(3))).toBe(false);
  expect(atStory(begin(4))).toBe(true);
});
