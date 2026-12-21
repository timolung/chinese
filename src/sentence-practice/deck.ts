// Deck → word ids → items. Shared by setup ("Start") and recap ("New round").

import { buildQueue, type ReviewMode } from "../review/queries.ts";
import { endOfLocalDay } from "../review/time.ts";
import { buildItems, type BuildCtx } from "./buildItems.ts";
import { unknownCount } from "../sentences/rank.ts";
import { MAX_UNKNOWN, fitsType } from "./pickSentence.ts";
import { shuffle } from "./rng.ts";
import type { Deck, ExerciseType, Item, TypeChoice } from "./types.ts";

const ALL = 100_000;

const ALL_TYPES: ExerciseType[] = ["fill", "order", "translate"];

export function deckWordIds(
  ctx: BuildCtx,
  mode: ReviewMode,
  choice: TypeChoice,
): string[] {
  const clock = mode.kind === "due" ? endOfLocalDay() : new Date();
  const ids = buildQueue(ctx.vocab, ctx.progress, mode, clock, { limit: ALL });
  const types = choice === "mix" ? ALL_TYPES : [choice];
  // Only words with a sentence usable by the chosen type (length limits
  // and unknown-word cap); Mix accepts any type.
  return ids.filter((id) => {
    const v = ctx.vocabById.get(id);
    if (!v) return false;
    return (ctx.corpus.byWord.get(v.simplified) ?? []).some((s) => {
      const unknown = unknownCount(s, v.simplified, ctx.progress, ctx.vocabByHeadword);
      return types.some((t) => fitsType(s, t, v.hsk_level) && unknown <= MAX_UNKNOWN[t]);
    });
  });
}

export function buildDeck(ctx: BuildCtx, deck: Deck, limit: number): Item[] {
  return buildItems(
    ctx,
    shuffle(deckWordIds(ctx, deck.mode, deck.type), ctx.rng),
    deck.type,
    limit,
  );
}
