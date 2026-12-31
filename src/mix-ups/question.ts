// What a pair is asked in: an easy sentence with its word, or the word alone if there is none.

import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { pickOne } from "../sentence-practice/rng.ts";
import { rankSentences } from "../sentences/rank.ts";
import type { Sentence } from "../sentences/types.ts";
import type { MixUp } from "./pairs.ts";

const LONGEST = 30; // characters, as for a fill-in
const MAX_UNKNOWN = 3;
const EASIEST = 5; // to choose from, so it isn't the same one every day

export function sentenceFor(ctx: BuildCtx, { w, a, b }: MixUp): Sentence | null {
  // With either of the two elsewhere in it, the answer would show.
  const ok = (ctx.corpus.byWord.get(w) ?? []).filter((s) => {
    const rest = s.zh.replaceAll(w, "");
    return s.zh.length <= LONGEST && !rest.includes(a) && !rest.includes(b);
  });
  const easy = rankSentences(ok, w, ctx.progress, ctx.vocabByHeadword).filter((r) => r.unknown <= MAX_UNKNOWN);
  return easy.length ? pickOne(easy.slice(0, EASIEST), ctx.rng).sentence : null;
}

// Both make a word, so without its meaning either could be right: 买 and 卖.
export const needsMeaning = ({ w, a, b }: MixUp, words: BuildCtx["vocabByHeadword"]): boolean =>
  words.has(w.replaceAll(a, b));
