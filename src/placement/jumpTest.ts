// The test to jump over some lessons: up to 20 of their words, of which four in five have to be right.

const LONGEST = 20;
export const jumpQuestions = (words: number): number => Math.min(LONGEST, words);
export const rightNeeded = (questions: number): number => Math.ceil(questions * 0.8);

// null while it could still go either way.
export function jumpPassed(answers: boolean[], questions: number): boolean | null {
  const right = answers.filter(Boolean).length;
  const need = rightNeeded(questions);
  if (right >= need) return true;
  return answers.length - right > questions - need ? false : null;
}
