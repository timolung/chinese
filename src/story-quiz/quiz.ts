// Questions about a story: which are left, and in what order they come.

export type Question = {
  q: string;
  // Left out when the question is asked in English, for the first lessons: they
  // don't have the words to ask one in Chinese.
  qEn?: string;
  // Two, with the Chinese and English of each, or one of them if asked in English.
  // The first is right; they are shown shuffled.
  choices: [string, string?][];
  para: number; // the paragraph with the answer, from 0
  quote: string; // the words in it that prove the answer
};
export type Quiz = Question[];

export const allLeft = (quiz: Quiz): number[] => quiz.map((_, i) => i);

// A wrong one goes behind the others and is asked again.
export const afterAnswer = ([now, ...rest]: number[], right: boolean): number[] =>
  right ? rest : [...rest, now];
