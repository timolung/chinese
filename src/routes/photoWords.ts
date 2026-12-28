import { scoreStory } from "../coverage/coverage.ts";
import type { Vocab } from "../data/types.ts";
import { segment } from "../stories/segmenter.ts";

// Lesson results use one leading digit and one per word in a Sheets number.
export const PHOTO_LIMIT = 14;

export function photoDictionary(vocab: Vocab[]) {
  const byText = new Map(vocab.map((v) => [v.simplified, v]));
  const maxLen = vocab.reduce((n, v) => Math.max(n, v.simplified.length), 1);
  return (text: string) => {
    const words = new Set<Vocab>();
    for (const token of segment(text, { has: (s) => byText.has(s), maxLen })) {
      const word = byText.get(token.text);
      if (word) words.add(word);
    }
    return [...words];
  };
}

export function photoCoverage(text: string, known: Set<string>) {
  const counts = new Map<string, number>();
  const chars = text.match(/\p{Script=Han}/gu) ?? [];
  for (const c of chars) counts.set(c, (counts.get(c) ?? 0) + 1);
  return scoreStory({ chars: [...counts.keys()], counts: [...counts.values()], total: chars.length }, known);
}
