// The test to jump over some lessons: up to 20 of their words, with three lives. The third miss ends it.

import { LIVES } from "../games/lives.ts";

const LONGEST = 20;
export const jumpQuestions = (words: number): number => Math.min(LONGEST, words);

const missesIn = (answers: boolean[]) => answers.filter((right) => !right).length;
export const livesAfter = (answers: boolean[]): number => Math.max(0, LIVES - missesIn(answers));

// null while there are questions left. With only a few, most of them have to be right.
export function jumpPassed(answers: boolean[], questions: number): boolean | null {
  if (livesAfter(answers) === 0) return false;
  return answers.length < questions ? null : missesIn(answers) < questions / 2;
}
