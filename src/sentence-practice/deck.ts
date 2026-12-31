// Deck → word ids → items. Shared by setup ("Start") and recap ("New round").

import { needWeight, weightedShuffle } from "../review/need.ts";
import { buildQueue } from "../review/queries.ts";
import { endOfLocalDay } from "../review/time.ts";
import { buildItems, type BuildCtx } from "./buildItems.ts";
import { unknownCount } from "../sentences/rank.ts";
import { MAX_UNKNOWN, fitsType } from "./pickSentence.ts";
import type { Deck, DeckMode, ExerciseType, Item, TypeChoice, WordFilter } from "./types.ts";

const ALL = 100_000;

const ALL_TYPES: ExerciseType[] = ["fill", "order", "translate"];

export function deckWordIds(
  ctx: BuildCtx,
  mode: DeckMode,
  choice: TypeChoice,
  { section, levels = [] }: WordFilter = {},
): string[] {
  const clock = mode.kind === "due" ? endOfLocalDay() : new Date();
  const vocab = ctx.vocab.filter(
    (v) => (!section || v.section === section) && (!levels.length || levels.includes(v.hsk_level)),
  );
  const ids =
    mode.kind === "all"
      ? vocab.map((v) => v.id)
      : buildQueue(vocab, ctx.progress, mode, clock, { limit: ALL });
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
    // The words that need it most tend to come up.
    weightedShuffle(
      deckWordIds(ctx, deck.mode, deck.type, deck.filter),
      (id) => needWeight(ctx.progress[id]),
      ctx.rng,
    ),
    deck.type,
    limit,
  );
}
