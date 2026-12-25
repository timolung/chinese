// An exercise for a lesson word, and which sentence it uses:
//   1. the sentence just missed, once more; after that, other ones
//   2. one it hasn't had in this lesson or earlier times through it, then
//      the one from an earlier time it had longest ago, if easy enough
//   3. any it hasn't had in this lesson, then the one it had longest ago
// Always the ones with the fewest unfamiliar words, or one more for a natural
// recording (preferRecorded.ts), and in 3 with any number
// of them; otherwise most new words would never reach translate.

import type { Vocab } from "../data/types.ts";
import { nextWord, STAGES, type Run, type Stage, type WordRun } from "../lesson/engine.ts";
import { makeItem, onlySentence, type BuildCtx } from "../sentence-practice/buildItems.ts";
import type { ExerciseType, Item } from "../sentence-practice/types.ts";

// Unfamiliar words, at most. Many words have only a few sentences, so a lower
// limit means more repeats and a higher one harder sentences.
const EASY = 3;

export function lessonItem(
  ctx: BuildCtx,
  word: Pick<WordRun, "id" | "used" | "seen" | "retry">,
  type: ExerciseType,
  peers?: Vocab[], // the lesson's words, to mix into the choices
): Item | null {
  const { id, used, seen = [], retry } = word;
  const make = (exclude: string[], maxUnknown: number, from = ctx) =>
    makeItem(from, id, [type], 1, new Set(exclude), maxUnknown, peers);

  const missed = retry && ctx.corpus.byId.get(retry);
  const text = ctx.vocabById.get(id)?.simplified;
  if (missed && text) {
    const item = make([], Infinity, onlySentence(ctx, text, missed));
    if (item) return item;
  }
  if (seen.length > 0)
    for (let i = 0; i <= seen.length; i++) {
      const item = make([...seen.slice(i), ...used], EASY);
      if (item) return item;
    }
  for (let i = 0; i <= used.length; i++) {
    const item = make(used.slice(i), Infinity);
    if (item) return item;
  }
  return null;
}

// Whether the word has a sentence to fill in besides this one.
export function hasOtherFill(ctx: BuildCtx, id: string, sentenceId: string): boolean {
  const item = lessonItem(ctx, { id, used: [sentenceId] }, "fill");
  return !!item && item.sentenceId !== sentenceId;
}

type Word = Parameters<typeof lessonItem>[1] & Pick<WordRun, "translateMisses">;

// The exercise for a stage. Reading is the goal, so half of them are led by the
// Chinese: every other fill-in hides its English, and every other last stage
// is reading instead of translating, or whichever of the two has a sentence.
// chineseFirst: see below.
export function stageItem(
  ctx: BuildCtx,
  word: Word,
  stage: Exclude<Stage, "flash">,
  chineseFirst: boolean,
  peers?: Vocab[],
): Item | null {
  if (stage === "translate") {
    const [a, b] = chineseFirst ? (["read", "translate"] as const) : (["translate", "read"] as const);
    const item = lessonItem(ctx, word, a, peers) ?? lessonItem(ctx, word, b, peers);
    // After a missed one, a different sentence matters more than which way
    // round it goes: fewer are short enough to type in Chinese.
    const repeats = item && !word.retry && item.sentenceId === word.used.at(-1);
    if (!word.translateMisses || !repeats) return item;
    const other = lessonItem(ctx, word, item.type === a ? b : a, peers);
    return other && other.sentenceId !== item.sentenceId ? other : item;
  }
  const item = lessonItem(ctx, word, stage, peers);
  return item && stage === "fill" && chineseFirst ? { ...item, hideEnglish: true } : item;
}

// Alternates from one exercise to the next. Sentences seen before (three each,
// if nothing is missed) shift it, so a redo asks the other way round. A missed
// translation comes back the same way round: the other way, its answer was
// just on screen.
export function isChineseFirst(run: Run): boolean {
  const w = nextWord(run);
  const again = w?.retry && STAGES[w.stage] === "translate";
  const turn = again ? w.last : run.turn;
  return (turn + (run.words[0]?.seen?.length ?? 0)) % 2 === 0;
}
