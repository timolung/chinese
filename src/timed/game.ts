// Timed game: a word falls, pick its meaning before it lands (or the meaning
// falls and you pick the word). Three lives, and each falls a little faster.
// Get them all right to win; a missed one comes back later. Pure; never
// touches word progress.

import type { Progress, Vocab } from "../data/types.ts";
import type { AnswerIn } from "../games/answerIn.tsx";
import type { Earned } from "../games/earned.ts";
import { tally } from "../games/lives.ts";
import { overlaps, shortMeaning, toMeaning } from "../games/meaning.ts";

export type Rng = () => number;

export type Drop = { word: Vocab; right: string; choices: string[] };
export type Answer = {
  word: Vocab;
  right: string;
  picked: string | null; // null = it landed first
  ms: number;
};
export type Game = {
  answerIn: AnswerIn;
  words: Vocab[];
  extra: Vocab[]; // only for wrong choices, when too few of `words` fit
  queue: Vocab[]; // still to fall
  drop: Drop;
  answers: Answer[];
  startedAt: number;
  goal?: number; // right answers to win; without one, every word
};

export const MIN_WORDS = 8;
export const RIGHT_PER_LIFE = 10;

// Each word falls a bit faster than the last, from 8 s down to 2 s. Top
// speed comes at word 30, or four fifths through a smaller pool, though never
// in under 12 words.
const SLOWEST = 8000;
const FASTEST = 2000;
export function fallMs(index: number, goal: number): number {
  return Math.round(SLOWEST * (FASTEST / SLOWEST) ** paceOf(index, goal));
}

// From 0 for the first word to 1 at top speed.
export function paceOf(index: number, goal: number): number {
  const steps = Math.max(12, Math.min(29, Math.round(goal * 0.8)));
  return Math.min(1, index / steps);
}

export const meaningOf = (word: Vocab) => shortMeaning(word.english, word.simplified);

// Would b also pass as right for a, or the other way round?
const clash = (a: Vocab, b: Vocab) =>
  a.simplified === b.simplified ||
  overlaps(toMeaning(a.english, a.simplified), toMeaning(b.english, b.simplified));

function shuffle<T>(items: T[], rng: Rng, weight: (item: T) => number = () => 1): T[] {
  return items
    .map((item) => ({ item, key: rng() ** (1 / weight(item)) }))
    .sort((a, b) => b.key - a.key)
    .map(({ item }) => item);
}

function makeDrop(
  word: Vocab,
  { answerIn, words, extra }: Pick<Game, "answerIn" | "words" | "extra">,
  rng: Rng,
): Drop {
  const wrong: Vocab[] = [];
  const fillFrom = (candidates: Vocab[]) => {
    for (const v of candidates) {
      if (wrong.length === 3) return;
      if (![word, ...wrong].some((w) => clash(w, v))) wrong.push(v);
    }
  };
  fillFrom(shuffle(words, rng));
  // Harder ones than the word asked would stand out.
  if (wrong.length < 3) fillFrom(extra.filter((v) => v.hsk_level <= word.hsk_level));
  const label = (v: Vocab) => (answerIn === "english" ? meaningOf(v) : v.simplified);
  return { word, right: label(word), choices: shuffle([word, ...wrong].map(label), rng) };
}

export function startGame(
  words: Vocab[], // the ones to ask
  vocab: Vocab[],
  progress: Progress,
  answerIn: AnswerIn,
  rng: Rng = Math.random,
  now = Date.now(),
): Game | null {
  if (words.length < MIN_WORDS) return null;
  const extra = shuffle(vocab, rng);
  // Words that get missed in flashcards tend to come sooner.
  const [first, ...queue] = shuffle(words, rng, ({ id }) => {
    const row = progress[id];
    return row ? 1 + Math.max(0, row.review_count - row.correct_count) : 1;
  });
  return {
    answerIn,
    words,
    extra,
    queue,
    drop: makeDrop(first, { answerIn, words, extra }, rng),
    answers: [],
    startedAt: now,
  };
}

// A round to a score, with some words among the first ten to fall. null: too few.
export const SOON = 10;
export function startRound(
  soon: Vocab[],
  others: Vocab[],
  goal: number,
  vocab: Vocab[],
  progress: Progress,
  answerIn: AnswerIn,
  rng: Rng = Math.random,
): Game | null {
  const game = startGame([...soon, ...others], vocab, progress, answerIn, rng);
  if (!game) return null;
  const order = [game.drop.word, ...game.queue];
  const rest = order.filter((w) => !soon.includes(w));
  const ahead = Math.max(0, SOON - soon.length);
  const [first, ...queue] = [...shuffle([...soon, ...rest.slice(0, ahead)], rng), ...rest.slice(ahead)];
  return { ...game, queue, drop: makeDrop(first, game, rng), goal: Math.min(goal, order.length) };
}

export const isRight = (a: Answer) => a.picked === a.right;

export const livesLeft = (game: Game) => tally(game.answers.map(isRight), { perLife: RIGHT_PER_LIFE }).lives;
export const rightCount = (game: Game) => game.answers.filter(isRight).length;
export const goalOf = (game: Game) => game.goal ?? game.words.length;
export const hasWon = (game: Game) => rightCount(game) === goalOf(game);
export const isOver = (game: Game) => livesLeft(game) === 0 || hasWon(game);

// What the last answer brought, if the game goes on.
export const earnedSince = (before: Game, now: Game): Earned | null =>
  !isOver(now) && livesLeft(now) > livesLeft(before) ? { seconds: 0, life: true } : null;

// What the word falling now would bring if it is answered right.
export const prizeOf = (game: Game): Earned | null => earnedSince(game, answer(game, game.drop.right, 0));

// What the last answer did bring.
export const prizeWon = (game: Game): Earned | null =>
  earnedSince({ ...game, answers: game.answers.slice(0, -1) }, game);

export function answer(game: Game, picked: string | null, ms: number): Game {
  const { word, right } = game.drop;
  return { ...game, answers: [...game.answers, { word, right, picked, ms }] };
}

export function nextDrop(game: Game, rng: Rng = Math.random): Game {
  const queue = [...game.queue];
  const last = game.answers[game.answers.length - 1];
  if (last && !isRight(last)) {
    // Back in at random, but not straight away unless it's the only one left.
    const at = Math.min(queue.length, 1 + Math.floor(rng() * queue.length));
    queue.splice(at, 0, last.word);
  }
  const word = queue.shift()!;
  return { ...game, queue, drop: makeDrop(word, game, rng) };
}
