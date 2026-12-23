import type { Vocab } from "./types.ts";
import raw from "../../data/vocab.json";
import { collapseRepeats } from "./duplicateWords.ts";

// Each word once. sameAs: ids of its repeats at other levels, which older
// progress, lessons and captions still use.
const { vocab, sameAs } = collapseRepeats(raw as Vocab[]);

export { sameAs };

export function useVocab(): Vocab[] {
  return vocab;
}

export function wordId(id: string): string {
  return sameAs.get(id) ?? id;
}

let byId: Map<string, Vocab> | null = null;

// Also finds a word by the id of a repeat.
export function vocabById(): Map<string, Vocab> {
  if (!byId) {
    byId = new Map(vocab.map((v) => [v.id, v]));
    for (const [from, to] of sameAs) byId.set(from, byId.get(to)!);
  }
  return byId;
}
