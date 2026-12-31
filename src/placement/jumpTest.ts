// The test to jump over some lessons: up to 20 of their words. The third miss ends it.

const LONGEST = 20;
const TOO_MANY = 3;
export const jumpQuestions = (words: number): number => Math.min(LONGEST, words);

const missesIn = (answers: boolean[]) => answers.filter((right) => !right).length;

// null while there are questions left. With only a few, most of them have to be right.
export function jumpPassed(answers: boolean[], questions: number): boolean | null {
  if (missesIn(answers) >= TOO_MANY) return false;
  return answers.length < questions ? null : missesIn(answers) < questions / 2;
}
