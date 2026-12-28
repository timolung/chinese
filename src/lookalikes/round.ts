// A round of look-alike questions: how many before the time is up? A studied
// word with one character missing. Choose that character or its meaning.
// One minute and three lives, and right answers earn more of both; a missed
// character comes back until it is right. Pure; never touches word progress.

import type { Progress, Vocab } from "../data/types.ts";
import { charactersOf } from "../data/knownCharacters.ts";
import type { Earned } from "../games/earned.ts";
import { tally } from "../games/lives.ts";
import { overlaps, type Meaning } from "../games/meaning.ts";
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
  goal: number; // characters to ask about, each counting once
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
const MAX_WRONG = 3;

type Askable = Map<string, { word: Vocab; wrong: string[]; weight: number }[]>;

// The characters whose meaning can't be confused with the answer's or with
// each other's.
function distinct(
  own: Meaning | null,
  chars: string[],
  meaning: (char: string) => Meaning | null,
): string[] {
  if (!own) return [];
  const taken = [own];
  return chars.filter((c) => {
    const m = meaning(c);
    if (!m || taken.some((t) => overlaps(t, m))) return false;
    taken.push(m);
    return true;
  });
}

// Every character that can be asked about, with the words to ask it in.
export function askable({ words, vocab, progress, lookalikes, gloss, meaning }: Deck): Askable {
  const studied = charactersOf(vocab, progress, ["learned", "learning"]);
  const pinyinOf = new Map<string, Set<string>>();
  for (const v of vocab) {
    if (!pinyinOf.has(v.simplified)) pinyinOf.set(v.simplified, new Set());
    pinyinOf.get(v.simplified)!.add(v.pinyin);
  }

  // With just a blank and pinyin, a homophone would also be right.
  for (const [char, info] of Object.entries(gloss ?? {})) {
    if (!pinyinOf.has(char)) pinyinOf.set(char, new Set([info.pinyin]));
  }

  const out: Askable = new Map();
  for (const word of words) {
    const row = progress[word.id];
    for (const answer of new Set(word.simplified)) {
      const alike = [...(lookalikes[answer] ?? "")].filter(
        (c) =>
          !word.simplified.includes(c) &&
          !pinyinOf.get(word.simplified.replaceAll(answer, c))?.has(word.pinyin),
      );
      const sorted = [
        ...alike.filter((c) => studied.has(c)),
        ...alike.filter((c) => !studied.has(c)),
      ];
      const options = meaning ? distinct(meaning(answer, word.simplified), sorted, meaning) : sorted;
      const wrong = options.slice(0, MAX_WRONG);
      if (wrong.length === 0) continue;
      if (!out.has(answer)) out.set(answer, []);
      out.get(answer)!.push({
        word,
        wrong,
        weight: row ? 1 + Math.max(0, row.review_count - row.correct_count) : 1,
      });
    }
  }
  return out;
}

function pickWeighted<T extends { weight: number }>(items: T[], rng: Rng): T {
  let at = rng() * items.reduce((n, i) => n + i.weight, 0);
  return items.find((i) => (at -= i.weight) < 0) ?? items[items.length - 1];
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function startRound(deck: Deck, rng: Rng = Math.random): Round | null {
  let left = [...askable(deck)].map(([answer, words]) => ({
    answer,
    words,
    weight: Math.max(...words.map((w) => w.weight)),
  }));
  if (left.length < MIN_QUESTIONS) return null;
  const questions: Question[] = [];
  while (left.length > 0) {
    const next = pickWeighted(left, rng);
    left = left.filter((c) => c !== next);
    const { word, wrong } = pickWeighted(next.words, rng);
    questions.push({
      word,
      answer: next.answer,
      choices: shuffle([next.answer, ...wrong], rng),
      retry: false,
    });
  }
  return { goal: questions.length, questions, answers: [], index: 0, timeUp: false };
}

// Record an answer. A miss is asked again a few questions later, in another
// word if there is one.
export function answer(
  round: Round,
  picked: string,
  ms: number,
  deck: Deck,
  rng: Rng = Math.random,
): Round {
  const question = round.questions[round.index];
  if (!question || round.answers.length > round.index) return round;
  const right = picked === question.answer;
  const took = Math.min(ms, msLeft(round)) + (right ? 0 : MISS_MS);
  const answers = [...round.answers, { question, picked, ms: took }];
  if (right) return { ...round, answers };

  const words = askable(deck).get(question.answer) ?? [];
  // Keep the mix-up only in a context where it is still a wrong answer.
  const others = words.filter((w) => w.word.simplified !== question.word.simplified && w.wrong.includes(picked));
  const other = others.length > 0 ? pickWeighted(others, rng) : null;
  const again: Question = {
    word: other?.word ?? question.word,
    answer: question.answer,
    choices: shuffle(other ? [question.answer, ...other.wrong] : question.choices, rng),
    retry: true,
  };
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
