// What a lesson's sentence says about the words in it, for when they come back (src/past-words). Pure.

import { STAGES, type Run, type WordRun } from "../lesson/engine.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { placeOf } from "../past-words/order.ts";
import type { WordAnswer } from "../past-words/store.ts";
import type { Grade, Item } from "../sentence-practice/types.ts";

const HAN = /\p{Script=Han}/u;

// The words that were asked: the practiced one first, then that of the other blank. Each is right
// or wrong by itself, also when the sentence as a whole is a miss.
export function answersIn(ctx: BuildCtx, item: Item, tok: string[], grade: Grade, picked = ""): WordAnswer[] {
  // Not item.wordId: an older lesson can hold the id of a repeated word.
  const own = { id: ctx.vocabById.get(item.wordId)?.id ?? item.wordId, right: grade !== "wrong" };
  if (item.type !== "fill") return [own];
  const filled = picked.split("|");
  const others = (item.blanks ?? []).flatMap((at, i) => {
    const id = tok[at] !== item.word && ctx.vocabByHeadword.get(tok[at])?.id;
    return id ? [{ id, right: filled[i] === tok[at] }] : [];
  });
  return [own, ...others];
}

// The words that were only read: not asked, nor looked up.
export function readIn(ctx: BuildCtx, item: Item, tok: string[], tapped: Set<string>): string[] {
  const asked = new Set([item.word, ...(item.type === "fill" ? (item.blanks ?? []).map((at) => tok[at]) : [])]);
  return [...new Set(tok)]
    .filter((t) => HAN.test(t) && !asked.has(t) && !tapped.has(t))
    .flatMap((t) => ctx.vocabByHeadword.get(t)?.id ?? []);
}

// Whether a lesson word's exercise counts as an answer on it: its first card in each part, and its
// sentences but for the one right after a miss.
export function isFirstAsk(run: Run, word: WordRun): boolean {
  if (run.opening?.length) return !!run.firstPass;
  return STAGES[word.stage] === "flash" ? word.shown === 0 : !word.missed;
}

// The context for a lesson, which knows how long words have waited.
export function withWaiting<T extends BuildCtx>(ctx: T, now = Date.now()): T {
  const places = new Map<string, number>();
  const waiting = (word: string) => {
    const had = places.get(word);
    if (had !== undefined) return had;
    const v = ctx.vocabByHeadword.get(word);
    const place = v ? placeOf(ctx.progress[v.id], v, now) : 0;
    places.set(word, place);
    return place;
  };
  return { ...ctx, waiting };
}
