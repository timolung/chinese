// Deck word ids → exercise items. Pure given an Rng.

import type { ProgressRow, Vocab } from "../data/types.ts";
import type { Corpus } from "../sentences/corpusStore.ts";
import type { Sentence } from "../sentences/types.ts";
import { pickDecoys } from "./decoys.ts";
import { glossWords, pickDistractors } from "./distractors.ts";
import { pickSentence } from "./pickSentence.ts";
import { shuffle } from "./rng.ts";
import type { ExerciseType, Item, Rng, Tile, TypeChoice } from "./types.ts";

export type BuildCtx = {
  corpus: Pick<Corpus, "byWord" | "byId">;
  vocab: Vocab[];
  vocabById: Map<string, Vocab>;
  vocabByHeadword: Map<string, Vocab>;
  progress: Record<string, ProgressRow>;
  rng: Rng;
};

const ALL: ExerciseType[] = ["fill", "order", "translate"];

export function fallbackOrder(preferred: ExerciseType): ExerciseType[] {
  return [preferred, ...ALL.filter((t) => t !== preferred)];
}

function shuffledTiles(s: Sentence, decoys: string[], rng: Rng): Tile[] {
  const real = s.tok.map((text) => ({ text, decoy: false }));
  const all = [...real, ...decoys.map((text) => ({ text, decoy: true }))];
  for (let i = 0; i < 20; i++) {
    const t = shuffle(all, rng);
    const order = t.filter((x) => !x.decoy).map((x) => x.text);
    if (order.join("\u0000") !== s.tok.join("\u0000")) return t;
  }
  // All real tokens identical (e.g. 谢谢 split oddly): accept as-is.
  return shuffle(all, rng);
}

export function makeItem(
  ctx: BuildCtx,
  wordId: string,
  types: ExerciseType[],
  attempt: 1 | 2,
  exclude?: Set<string>,
): Item | null {
  const v = ctx.vocabById.get(wordId);
  if (!v) return null;
  const candidates = ctx.corpus.byWord.get(v.simplified) ?? [];
  for (const type of types) {
    const s = pickSentence({
      candidates,
      word: v.simplified,
      wordLevel: v.hsk_level,
      type,
      exclude,
      progress: ctx.progress,
      vocabByHeadword: ctx.vocabByHeadword,
      rng: ctx.rng,
    });
    if (!s) continue;
    const item: Item = {
      wordId,
      word: v.simplified,
      type,
      sentenceId: s.id,
      attempt,
    };
    if (type === "fill") {
      const ds = pickDistractors({
        target: v,
        vocab: ctx.vocab,
        k: 3,
        exclude: new Set(s.tok),
        avoidGloss: glossWords(v),
        rng: ctx.rng,
      });
      if (ds.length < 3) continue;
      item.choices = shuffle(
        [v.simplified, ...ds.map((d) => d.simplified)],
        ctx.rng,
      );
    } else if (type === "order") {
      const decoys = pickDecoys({
        sentence: s,
        target: v,
        vocab: ctx.vocab,
        vocabByHeadword: ctx.vocabByHeadword,
        rng: ctx.rng,
      });
      item.tiles = shuffledTiles(s, decoys, ctx.rng);
    }
    return item;
  }
  return null;
}

export function preferredType(
  choice: TypeChoice,
  status: ProgressRow["status"] | undefined,
  learnedIndex: number,
): ExerciseType {
  if (choice !== "mix") return choice;
  if (status !== "learned") return "fill";
  return learnedIndex % 2 === 0 ? "order" : "translate";
}

export function buildItems(
  ctx: BuildCtx,
  wordIds: string[],
  choice: TypeChoice,
  limit: number,
): Item[] {
  const items: Item[] = [];
  let learnedIndex = 0;
  for (const id of wordIds) {
    if (items.length >= limit) break;
    const status = ctx.progress[id]?.status;
    const pref = preferredType(choice, status, learnedIndex);
    if (choice === "mix" && status === "learned") learnedIndex++;
    const item = makeItem(ctx, id, fallbackOrder(pref), 1);
    if (item) items.push(item);
  }
  return items;
}

// Re-queue a missed item once: same word, different sentence; prefer the
// same type, then fill-in.
export function requeueItem(ctx: BuildCtx, item: Item): Item | null {
  if (item.attempt !== 1) return null;
  const types = [...new Set<ExerciseType>([item.type, "fill"])];
  return makeItem(ctx, item.wordId, types, 2, new Set([item.sentenceId]));
}
