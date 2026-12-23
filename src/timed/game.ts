// Timed game: a word falls, pick its meaning before it lands (or the meaning
// falls and you pick the word). Three lives, and each falls a little faster.
// Get them all right to win; a missed one comes back later. Pure; never
// touches word progress.

import type { Progress, Vocab } from "../data/types.ts";
import type { AnswerIn } from "../games/answerIn.tsx";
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
  extra: Vocab[]; // only for wrong choices, when `words` has too few
  queue: Vocab[]; // still to fall
  drop: Drop;
  answers: Answer[];
  startedAt: number;
};

export const LIVES = 3;
export const RIGHT_PER_LIFE = 50;
export const MIN_WORDS = 8;

// Each word falls a bit faster than the last, from 8 s down to 2 s. Top
// speed comes at word 30, or four fifths through a smaller pool, though never
// in under 12 words.
const SLOWEST = 8000;
const FASTEST = 2000;
export function fallMs(index: number, goal: number): number {
  const steps = Math.max(12, Math.min(29, Math.round(goal * 0.8)));
  return Math.round(SLOWEST * (FASTEST / SLOWEST) ** Math.min(1, index / steps));
}

export const meaningOf = (word: Vocab) => shortMeaning(word.english);

// Would b also pass as right for a, or the other way round?
const clash = (a: Vocab, b: Vocab) =>
  a.simplified === b.simplified || overlaps(toMeaning(a.english), toMeaning(b.english));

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
  const mixed = shuffle(words, rng);
  const wrong: Vocab[] = [];
  // Same part of speech first, so "to …" doesn't give verbs away.
  for (const v of [
    ...mixed.filter((v) => v.pos === word.pos),
    ...mixed.filter((v) => v.pos !== word.pos),
    ...extra,
  ]) {
    if (wrong.length === 3) break;
    if (![word, ...wrong].some((w) => clash(w, v))) wrong.push(v);
  }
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
  const extra = shuffle(vocab.filter((v) => v.hsk_level === 1), rng);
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

export const isRight = (a: Answer) => a.picked === a.right;

// A miss costs a life; every 50th right answer gives one back, if any is lost.
export function livesLeft({ answers }: Game): number {
  let lives = LIVES;
  let right = 0;
  for (const a of answers) {
    if (!isRight(a)) lives--;
    else if (++right % RIGHT_PER_LIFE === 0) lives = Math.min(LIVES, lives + 1);
  }
  return lives;
}

export const rightCount = (game: Game) => game.answers.filter(isRight).length;
export const goalOf = (game: Game) => game.words.length;
export const hasWon = (game: Game) => rightCount(game) === goalOf(game);
export const isOver = (game: Game) => livesLeft(game) === 0 || hasWon(game);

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
