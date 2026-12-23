// Fallback pinyin + glosses for characters that aren't HSK words on
// their own (data/char-gloss.json, built by scripts/build-char-gloss.mjs
// from CC-CEDICT, ~130 KB). Fetched lazily once.

import charGlossUrl from "../../data/char-gloss.json?url";
import { lazyJson } from "./lazyJson.ts";

export type CharGloss = { pinyin: string; english: string[] };

export const useCharGloss = lazyJson<Record<string, CharGloss>>(charGlossUrl);
