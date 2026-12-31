// "What does 花 mean here?" for a word with more than one meaning: a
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

// back: a word that came back for this meaning, and the sentence shown with it. Mostly asks
// about that one, but not always, or the answer would be known.
export function meaningQuestion(
  ctx: BuildCtx,
  pool: Vocab[],
  data: Data,
  word: Vocab,
  rand: Rand,
  back?: { meaning: string; shown?: string },
): MeaningQuestion | null {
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
  const notShown = (all: Sentence[]) => {
    const other = all.filter((s) => s.id !== back?.shown);
    return other.length > 0 ? other : all;
  };
  const asked = meanings.map((m) => ({ right: m.en[0], from: notShown(sentencesOf(m.s)) })).filter((m) => m.from.length > 0);
  // With sentences for one meaning only, the answer would always be the same.
  if (asked.length < (back ? 1 : 2)) return null;
  const its = rand() < 0.75 ? asked.find((m) => m.right === back?.meaning) : undefined;
  const { right, from } = its ?? asked[Math.floor(rand() * asked.length)];
  const own = meanings.map((m) => m.en[0]);
  const others = otherMeanings(pool, data, rand, word, Math.max(0, CHOICES - own.length));
  return { sentence: from[Math.floor(rand() * from.length)], right, choices: shuffle([...own, ...others], rand) };
}
