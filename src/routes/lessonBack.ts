// A word the learner knows that comes back for another meaning, one taught at a higher HSK
// level than the word itself: 花 is "flower" at HSK 1 and also "to spend" at HSK 2. The
// lowest level first, each once. Pure.

import type { Vocab } from "../data/types.ts";
import type { Run } from "../lesson/engine.ts";
import { isUnseen } from "../review/sm2.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { fitsType } from "../sentence-practice/pickSentence.ts";
import { unknownCount } from "../sentences/rank.ts";
import type { Sentence } from "../sentences/types.ts";

export type Back = { word: Vocab; known: string; meaning: string; level: number; sentence: Sentence };

export const backKey = (word: string, meaning: string) => `${word}|${meaning}`;

export function wordBack(ctx: BuildCtx, run: Run, shown: Set<string>): Back | null {
  const inLesson = new Set(run.words.map((w) => ctx.vocabById.get(w.id)?.simplified));
  const lowest = new Map<string, Vocab>();
  for (const v of ctx.vocab)
    if (v.hsk_level < (lowest.get(v.simplified)?.hsk_level ?? Infinity)) lowest.set(v.simplified, v);

  const due = [...lowest.values()]
    .filter((v) => !inLesson.has(v.simplified) && !isUnseen(ctx.progress[v.id]))
    .flatMap((word) => {
      // Only those of a level the learner has reached.
      const [main, ...others] = ctx.meanings?.(word.simplified) ?? [];
      return others
        .filter((m) => m.hsk > word.hsk_level && !shown.has(backKey(word.simplified, m.en[0])))
        .map((m) => ({ word, known: main.en[0], meaning: m.en[0], all: m.en.join("; "), level: m.hsk, s: m.s }));
    })
    .sort((a, b) => a.level - b.level);

  for (const { s, all: _, ...rest } of due) {
    const w = rest.word.simplified;
    const unknown = (x: Sentence) => unknownCount(x, w, ctx.progress, ctx.vocabByHeadword);
    const [sentence] = s
      .flatMap((id) => ctx.corpus.byId.get(id) ?? [])
      .filter((x) => x.tok.includes(w) && fitsType(x, "read", rest.level))
      .sort((a, b) => unknown(a) - unknown(b) || a.tok.length - b.tok.length);
    if (sentence) return { ...rest, sentence };
  }
  return null;
}
