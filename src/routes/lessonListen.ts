// "Build what you hear" in a lesson: takes the place of putting a sentence in order, for the
// words that aren't a reply. Only with a recorded sentence that is easy enough and hasn't come
// up yet; the browser's voice is no good to learn from.

import type { Run, WordRun } from "../lesson/engine.ts";
import type { Vocab } from "../data/types.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { fitsType } from "../sentence-practice/pickSentence.ts";
import type { Item } from "../sentence-practice/types.ts";
import { unknownCount } from "../sentences/rank.ts";
import { lessonItem } from "./lessonItem.ts";

const MAX_UNKNOWN = 2; // unfamiliar words, as for a reply

// Whether the learner can follow the sentence: words of this lesson don't count.
function easy(ctx: BuildCtx, run: Run, word: string, id: string): boolean {
  const s = ctx.corpus.byId.get(id);
  if (!s) return false;
  const lesson = new Set(run.words.map((w) => ctx.vocabById.get(w.id)?.simplified));
  const others = { ...s, tok: s.tok.filter((t) => !lesson.has(t)) };
  return unknownCount(others, word, ctx.progress, ctx.vocabByHeadword) <= MAX_UNKNOWN;
}

// The word's only sentence to listen to, if there is just one, so the fill-in can leave it.
function onlyOne(ctx: BuildCtx, run: Run, word: WordRun): string | undefined {
  const v = ctx.vocabById.get(word.id);
  if (!v) return;
  const all = (ctx.corpus.byWord.get(v.simplified) ?? []).filter(
    (s) => fitsType(s, "listen", v.hsk_level) && easy(ctx, run, v.simplified, s.id),
  );
  return all.length === 1 ? all[0].id : undefined;
}

export function withoutHeard(ctx: BuildCtx, run: Run, word: WordRun, usual: (w: WordRun) => Item | null): Item | null {
  const kept = word.retry ? undefined : onlyOne(ctx, run, word);
  const item = kept && usual({ ...word, used: [...word.used.filter((id) => id !== kept), kept] });
  return item && item.sentenceId !== kept && easy(ctx, run, item.word, item.sentenceId) ? item : usual(word);
}

// `usual`: what it would be put in order. That comes instead when nothing is left to hear, or
// for a sentence just missed that has no recording.
export function heardItem(ctx: BuildCtx, run: Run, word: WordRun, peers: Vocab[], usual: Item | null): Item | null {
  const item = lessonItem(ctx, word, "listen", peers);
  if (!item || !easy(ctx, run, item.word, item.sentenceId)) return usual;
  if (item.sentenceId === usual?.sentenceId) return item;
  return word.retry || word.used.includes(item.sentenceId) ? usual : item;
}
