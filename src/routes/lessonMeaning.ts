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

// about: only this meaning, had or not: a word that came back for it, or a question asked
// again. With sentences not to use if there are others, or the only one to use.
export function meaningQuestion(
  ctx: BuildCtx,
  pool: Vocab[],
  data: Data,
  word: Vocab,
  rand: Rand,
  about?: { meaning: string; not?: string[]; only?: string },
): MeaningQuestion | null {
  const w = word.simplified;
  const meanings = [...(ctx.meanings?.(w) ?? [])];
  const come = about && ctx.coming?.(w).find((m) => m.en[0] === about.meaning);
  if (come) meanings.push(come);
  if (meanings.length < 2) return null;
  const sentencesOf = (ids: string[]) =>
    ids
      .flatMap((id) => ctx.corpus.byId.get(id) ?? [])
      .filter(
        (s) =>
          s.tok.includes(w) &&
          fitsType(s, "read", word.hsk_level) &&
          (!!about || unknownCount(s, w, ctx.progress, ctx.vocabByHeadword) <= MAX_UNKNOWN.fill),
      );
  const notShown = (all: Sentence[]) => {
    const other = all.filter((s) => (about?.only ? s.id === about.only : !about?.not?.includes(s.id)));
    return other.length > 0 ? other : all;
  };
  const asked = meanings.map((m) => ({ right: m.en[0], from: notShown(sentencesOf(m.s)) })).filter((m) => m.from.length > 0);
  // With sentences for one meaning only, the answer would always be the same.
  if (!about && asked.length < 2) return null;
  const one = about ? asked.find((m) => m.right === about.meaning) : asked[Math.floor(rand() * asked.length)];
  if (!one) return null;
  const { right, from } = one;
  const own = meanings.map((m) => m.en[0]);
  const others = otherMeanings(pool, data, rand, word, Math.max(0, CHOICES - own.length));
  return { sentence: from[Math.floor(rand() * from.length)], right, choices: shuffle([...own, ...others], rand) };
}
