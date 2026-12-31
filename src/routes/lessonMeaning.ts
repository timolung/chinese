// "What does 花 mean here?" for a lesson word with more than one meaning: a
// sentence that uses one of them, and that meaning among its others and some of
// other words. Pure.

import type { Vocab } from "../data/types.ts";
import { otherMeanings, shuffle, type Data, type Rand } from "../select-all/rounds.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { fitsType, MAX_UNKNOWN } from "../sentence-practice/pickSentence.ts";
import { unknownCount } from "../sentences/rank.ts";
import type { Sentence } from "../sentences/types.ts";

export type MeaningQuestion = { sentence: Sentence; right: string; choices: string[] };

const CHOICES = 4;

export function meaningQuestion(ctx: BuildCtx, pool: Vocab[], data: Data, word: Vocab, rand: Rand): MeaningQuestion | null {
  const w = word.simplified;
  const meanings = ctx.meanings?.(w) ?? [];
  if (meanings.length < 2) return null;
  const sentencesOf = (ids: string[]) =>
    ids
      .flatMap((id) => ctx.corpus.byId.get(id) ?? [])
      .filter(
        (s) =>
          s.tok.includes(w) &&
          fitsType(s, "read", word.hsk_level) &&
          unknownCount(s, w, ctx.progress, ctx.vocabByHeadword) <= MAX_UNKNOWN.fill,
      );
  const asked = meanings.map((m) => ({ right: m.en[0], from: sentencesOf(m.s) })).filter((m) => m.from.length > 0);
  // With sentences for one meaning only, the answer would always be the same.
  if (asked.length < 2) return null;
  const { right, from } = asked[Math.floor(rand() * asked.length)];
  const own = meanings.map((m) => m.en[0]);
  const others = otherMeanings(pool, data, rand, word, Math.max(0, CHOICES - own.length));
  return { sentence: from[Math.floor(rand() * from.length)], right, choices: shuffle([...own, ...others], rand) };
}
