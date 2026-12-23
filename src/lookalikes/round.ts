// A round of look-alike questions: a studied word with one character missing,
// and similar characters to choose from. Or, answering in English, the
// character alone with the meanings of similar ones. Pure; never touches word
// progress.

import type { Progress, Vocab } from "../data/types.ts";
import { charactersOf } from "../data/knownCharacters.ts";
import { overlaps, type Meaning } from "../games/meaning.ts";

export type Lookalikes = Record<string, string>; // most alike first
export type Rng = () => number;

export type Question = {
  word: Vocab;
  answer: string; // hidden everywhere it appears in the word
  choices: string[]; // characters, also when shown by their meaning
  retry: boolean;
};
export type Answer = { question: Question; picked: string };
export type Round = { questions: Question[]; answers: Answer[]; index: number };

export type Deck = {
  words: Vocab[]; // the ones to ask
  vocab: Vocab[];
  progress: Progress;
  lookalikes: Lookalikes;
  // Set when answering in English; null = no usable meaning.
  meaning?: (char: string) => Meaning | null;
};

export const ROUND_SIZE = 10;
export const MIN_QUESTIONS = 4;
const MAX_WRONG = 3;

type Askable = Map<string, { word: Vocab; wrong: string[]; weight: number }[]>;

// The characters whose meaning can't be confused with the answer's or with
// each other's.
function distinct(
  answer: string,
  chars: string[],
  meaning: (char: string) => Meaning | null,
): string[] {
  const own = meaning(answer);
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
export function askable({ words, vocab, progress, lookalikes, meaning }: Deck): Askable {
  const studied = charactersOf(vocab, progress, ["learned", "learning"]);
  const pinyinOf = new Map<string, Set<string>>();
  for (const v of vocab) {
    if (!pinyinOf.has(v.simplified)) pinyinOf.set(v.simplified, new Set());
    pinyinOf.get(v.simplified)!.add(v.pinyin);
  }

  const out: Askable = new Map();
  for (const word of words) {
    const row = progress[word.id];
    for (const answer of new Set(word.simplified)) {
      const alike = [...(lookalikes[answer] ?? "")].filter(
        (c) =>
          meaning !== undefined ||
          (!word.simplified.includes(c) &&
            // Would also be right: another word that sounds the same.
            !pinyinOf.get(word.simplified.replaceAll(answer, c))?.has(word.pinyin)),
      );
      const sorted = [
        ...alike.filter((c) => studied.has(c)),
        ...alike.filter((c) => !studied.has(c)),
      ];
      const wrong = (meaning ? distinct(answer, sorted, meaning) : sorted).slice(0, MAX_WRONG);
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
  while (questions.length < ROUND_SIZE && left.length > 0) {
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
  return { questions, answers: [], index: 0 };
}

// Record an answer. A first miss is asked again at the end, in another
// word if there is one.
export function answer(
  round: Round,
  picked: string,
  deck: Deck,
  rng: Rng = Math.random,
): Round {
  const question = round.questions[round.index];
  if (!question || round.answers.length > round.index) return round;
  const answers = [...round.answers, { question, picked }];
  if (picked === question.answer || question.retry) return { ...round, answers };

  const words = askable(deck).get(question.answer) ?? [];
  const others = words.filter((w) => w.word.simplified !== question.word.simplified);
  const other = others.length > 0 ? pickWeighted(others, rng) : null;
  const again: Question = {
    word: other?.word ?? question.word,
    answer: question.answer,
    // Always offer the one it was mistaken for.
    choices: shuffle(
      [
        question.answer,
        ...new Set([picked, ...(other?.wrong ?? question.choices)]),
      ]
        .filter((c, i, all) => all.indexOf(c) === i)
        .slice(0, MAX_WRONG + 1),
      rng,
    ),
    retry: true,
  };
  return { ...round, answers, questions: [...round.questions, again] };
}

export function next(round: Round): Round {
  return round.answers.length > round.index
    ? { ...round, index: round.index + 1 }
    : round;
}

export type Summary = {
  asked: number;
  firstTry: number;
  mixUps: { word: Vocab; answer: string; picked: string }[]; // once per pair
};

export function summarize({ answers }: Round): Summary {
  const first = answers.filter((a) => !a.question.retry);
  const mixUps = new Map<string, Summary["mixUps"][number]>();
  for (const { question, picked } of answers) {
    const key = [question.answer, picked].sort().join("");
    if (picked !== question.answer && !mixUps.has(key))
      mixUps.set(key, { word: question.word, answer: question.answer, picked });
  }
  return {
    asked: first.length,
    firstTry: first.filter((a) => a.picked === a.question.answer).length,
    mixUps: [...mixUps.values()],
  };
}
