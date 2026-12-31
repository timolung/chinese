// Which meanings of a word the learner has had. Those of the word's own HSK level come
// with its lesson; one of a higher level stays locked until the lesson the word comes back
// in for it (src/routes/lessonBack.ts), however far the learner is. Pure.

import later from "../../data/later-meanings.json";
import type { Sentence } from "../sentences/types.ts";
import type { WordMeaning } from "./useWordMeanings.ts";

// How a meaning is saved once had. If its wording changes, data/later-meanings.json says
// what it is called now: "word|old wording": "new wording".
export const meaningKey = (word: string, meaning: WordMeaning) => `${word}|${meaning.en[0]}`;

const renamed = Object.entries(later as Record<string, string | null>).filter(([, to]) => to);

export function withRenamed(saved: Iterable<string>, names = renamed): Set<string> {
  const all = new Set(saved);
  for (const [old, to] of names) if (all.has(old)) all.add(`${old.split("|")[0]}|${to}`);
  return all;
}

export function splitMeanings(word: string, meanings: WordMeaning[] | undefined, level: number, had: Set<string>) {
  const open: WordMeaning[] = [];
  const locked: WordMeaning[] = [];
  for (const [i, m] of (meanings ?? []).entries())
    (i === 0 || m.hsk <= level || had.has(meaningKey(word, m)) ? open : locked).push(m);
  return { open, locked };
}

// The sentences of each word, without those that use a locked meaning.
export function openSentences(
  byWord: Map<string, Sentence[]>,
  lockedOf: Iterable<[string, WordMeaning[]]>,
): Map<string, Sentence[]> {
  const out = new Map(byWord);
  for (const [word, locked] of lockedOf) {
    const ids = new Set(locked.flatMap((m) => m.s));
    const rest = byWord.get(word)?.filter((s) => !ids.has(s.id));
    if (rest?.length) out.set(word, rest);
  }
  return out;
}
