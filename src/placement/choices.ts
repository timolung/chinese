// The meaning of a word and three wrong ones: of words of its level and, if there are enough, its
// kind, that can't pass as right.

import type { Vocab } from "../data/types.ts";
import { overlaps, toMeaning } from "../games/meaning.ts";

export const shuffled = <T,>(items: T[], rng: () => number = Math.random): T[] =>
  items.map((item) => ({ item, at: rng() })).sort((a, b) => a.at - b.at).map(({ item }) => item);

export const meaningOf = (v: Vocab): string => toMeaning(v.english, v.simplified).label;

export function choicesFor(word: Vocab, vocab: Vocab[], rng: () => number = Math.random): string[] {
  const taken = [toMeaning(word.english, word.simplified)];
  const level = shuffled(vocab.filter((v) => v.hsk_level === word.hsk_level && v.simplified !== word.simplified), rng);
  const sameKind = (v: Vocab) => v.pos === word.pos;
  for (const v of [...level.filter(sameKind), ...level.filter((v) => !sameKind(v))]) {
    if (taken.length === 4) break;
    const meaning = toMeaning(v.english, v.simplified);
    if (!taken.some((t) => overlaps(t, meaning))) taken.push(meaning);
  }
  return shuffled(taken.map((t) => t.label), rng);
}
