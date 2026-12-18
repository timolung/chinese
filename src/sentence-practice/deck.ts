// Deck → word ids → items. Shared by setup ("Start") and recap ("New round").

import { buildQueue, type ReviewMode } from "../review/queries.ts";
import { endOfLocalDay } from "../review/time.ts";
import { buildItems, type BuildCtx } from "./buildItems.ts";
import { unknownCount } from "../sentences/rank.ts";
import { MAX_UNKNOWN } from "./pickSentence.ts";
import { shuffle } from "./rng.ts";
import type { Deck, Item } from "./types.ts";

const ALL = 100_000;
const LOOSEST = Math.max(...Object.values(MAX_UNKNOWN));

export function deckWordIds(ctx: BuildCtx, mode: ReviewMode): string[] {
  const clock = mode.kind === "due" ? endOfLocalDay() : new Date();
  const ids = buildQueue(ctx.vocab, ctx.progress, mode, clock, { limit: ALL });
  // Only words with at least one sentence whose context the learner can
  // mostly read (within the loosest exercise's unknown-word cap).
  return ids.filter((id) => {
    const v = ctx.vocabById.get(id);
    if (!v) return false;
    return (ctx.corpus.byWord.get(v.simplified) ?? []).some(
      (s) =>
        unknownCount(s, v.simplified, ctx.progress, ctx.vocabByHeadword) <=
        LOOSEST,
    );
  });
}

export function buildDeck(ctx: BuildCtx, deck: Deck, limit: number): Item[] {
  return buildItems(
    ctx,
    shuffle(deckWordIds(ctx, deck.mode), ctx.rng),
    deck.type,
    limit,
  );
}
