// A round of look-alike questions: how many before the time is up? A studied
// word with one character missing. Choose that character or its meaning.
// One minute and three lives, and right answers earn more of both; a missed
// character comes back until it is right. Pure; never touches word progress.

import type { Progress, Vocab } from "../data/types.ts";
import { questionsFor, shuffle } from "./questions.ts";
import type { Earned } from "../games/earned.ts";
import { tally } from "../games/lives.ts";
import type { Meaning } from "../games/meaning.ts";
import { totalMs } from "../games/scores.ts";

export type Lookalikes = Record<string, string>; // most alike first
export type Rng = () => number;

export type Question = {
  word: Vocab;
  answer: string; // hidden everywhere it appears in the word
  choices: string[]; // characters, also when shown by their meaning
  retry: boolean;
};
export type Answer = { question: Question; picked: string; ms: number };
export type Round = {
  goal: number; // words to ask about, each counting once
  questions: Question[]; // misses are added again a bit later
  answers: Answer[];
  index: number;
  timeUp: boolean;
};

export type Deck = {
  words: Vocab[]; // the ones to ask
  vocab: Vocab[];
  progress: Progress;
  lookalikes: Lookalikes;
  gloss?: Record<string, { pinyin: string }>; // characters outside the word list
  // Set when answering in English; null = no usable meaning.
  meaning?: (char: string, word?: string) => Meaning | null;
};

export const ROUND_MS = 60_000; // to start with
// A second for each right answer, so only a perfect player who needs no longer
// than that could go on forever.
export const RIGHT_PER_BONUS = 5;
export const BONUS_MS = 5000;
export const RIGHT_PER_LIFE = 15;
const RIGHT_AT_FULL_PACE = 60;
// How long a miss shows what each choice was, while the clock runs on.
export const MISS_MS = 2500;
export const MIN_QUESTIONS = 4;
const BEFORE_RETRY = 5; // other questions, if there are any left

export function startRound(deck: Deck, rng: Rng = Math.random): Round | null {
  if (deck.words.length < MIN_QUESTIONS) return null;
  const questions = questionsFor(deck, rng);
  return { goal: questions.length, questions, answers: [], index: 0, timeUp: false };
}

// Retry the same word and blank so a miss cannot displace another word.
export function answer(
  round: Round,
  picked: string,
  ms: number,
  _deck: Deck,
  rng: Rng = Math.random,
): Round {
  const question = round.questions[round.index];
  if (!question || round.answers.length > round.index) return round;
  const right = picked === question.answer;
  const took = Math.min(ms, msLeft(round)) + (right ? 0 : MISS_MS);
  const answers = [...round.answers, { question, picked, ms: took }];
  if (right) return { ...round, answers };

  const again = { ...question, choices: shuffle(question.choices, rng), retry: true };
  const questions = [...round.questions];
  questions.splice(round.index + 1 + BEFORE_RETRY, 0, again);
  return { ...round, answers, questions };
}

export function next(round: Round): Round {
  return round.answers.length > round.index
    ? { ...round, index: round.index + 1 }
    : round;
}

export const isRight = (a: Answer) => a.picked === a.question.answer;
export const rightCount = (round: Round) => round.answers.filter(isRight).length;
const tallyOf = (round: Round) =>
  tally(round.answers.map(isRight), { perLife: RIGHT_PER_LIFE, perBonus: RIGHT_PER_BONUS });
export const livesLeft = (round: Round) => tallyOf(round).lives;
export const msEarned = (round: Round) => tallyOf(round).bonuses * BONUS_MS;
const msGiven = (round: Round) => ROUND_MS + msEarned(round);
export const msLeft = (round: Round) => msGiven(round) - totalMs(round.answers);
// Up to all there was, with any time spent on a question left unanswered.
export const msTaken = (round: Round) =>
  round.timeUp ? msGiven(round) : Math.min(msGiven(round), totalMs(round.answers));
export const isOver = (round: Round) =>
  round.timeUp ||
  msLeft(round) <= 0 ||
  livesLeft(round) === 0 ||
  rightCount(round) === round.goal;

// What the last answer brought, if the round goes on.
export function earnedSince(before: Round, now: Round): Earned | null {
  const seconds = (msEarned(now) - msEarned(before)) / 1000;
  const life = livesLeft(now) > livesLeft(before);
  return !isOver(now) && (seconds > 0 || life) ? { seconds, life } : null;
}

// What the question on screen would bring if it is answered right.
export function prizeOf(round: Round): Earned | null {
  const question = round.questions[round.index];
  if (!question || round.answers.length > round.index) return null;
  return earnedSince(round, {
    ...round,
    answers: [...round.answers, { question, picked: question.answer, ms: 0 }],
  });
}

// What the last answer did bring.
export const prizeWon = (round: Round): Earned | null =>
  earnedSince({ ...round, answers: round.answers.slice(0, -1) }, round);

// Over, for the player too: a miss can use up the time that is left, but the
// clock runs on while its result shows.
export function hasEnded(round: Round): boolean {
  const last = round.answers[round.index];
  const showsMiss = last !== undefined && !isRight(last);
  return isOver(round) && !(showsMiss && livesLeft(round) > 0 && !round.timeUp);
}

// How intense it is, from 0 to 1: how far down the clock is, or how many are
// right, whichever is further. Time earned gives some relief, but every right
// answer builds it up, also for a quick player whose clock hardly moves.
// `open`: how long the question on screen has been up.
export const paceOf = (round: Round, open: number) =>
  Math.min(1, Math.max(1 - (msLeft(round) - open) / ROUND_MS, rightCount(round) / RIGHT_AT_FULL_PACE));

export type MixUp = { question: Question; picked: string };

// Each pair once, whichever way round.
export function mixUpsIn({ answers }: Round): MixUp[] {
  const mixUps = new Map<string, MixUp>();
  for (const { question, picked } of answers) {
    const key = [question.answer, picked].sort().join("");
    if (picked !== question.answer && !mixUps.has(key))
      mixUps.set(key, { question, picked });
  }
  return [...mixUps.values()];
}
