// The meanings of a word, apart from each other (花: flower; to spend), the main one first, with
// the sentences that use each. Built by scripts/import-word-meanings.mjs, so far for HSK 1 to 5; other
// words only have the flat list in vocab.json. Fetched lazily once.

import url from "../../data/word-meanings.json?url";
import { lazyJson } from "../breakdown-drilldown/lazyJson.ts";

export type WordMeaning = {
  en: string[]; // say the same thing
  hsk: number; // the level that teaches it
  s: string[]; // sentence ids
};

export const useWordMeanings = lazyJson<Record<string, WordMeaning[]>>(url);
