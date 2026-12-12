// Shared visual treatment for a single Chinese word token in reader
// surfaces (story paragraphs, video caption strip). Both feature
// folders import this instead of duplicating the className logic so
// the two surfaces never drift apart.
//
// Signal design: known words read like normal body text (full white,
// no decoration). Words you don't know yet get a subtle amber tint
// so the eye lands on them without fighting the baseline typography.
// CEDICT-only words (proper nouns, names) get a dimmer tint — they
// let you tap for a lookup but aren't part of the HSK learning goal.
// The currently-tapped token wins an attention-grabbing sky accent.

import type { ProgressRow } from "../data/types.ts";

export type TokenState = {
  // Has an HSK vocab entry (participates in SM-2).
  inHsk: boolean;
  // Any kind of dictionary data available (HSK or CEDICT).
  hasDict: boolean;
  // Progress status if known to the SM-2 system.
  status: ProgressRow["status"] | null;
  // This exact token is currently selected / its popup is open.
  isActive: boolean;
};

export function tokenClass(state: TokenState): string {
  const base = "rounded px-0.5 transition";
  if (state.isActive) {
    return `${base} bg-sky-900/70 text-sky-100`;
  }
  const known = state.status === "learned";
  if (known) {
    // Nothing to signal — read it like normal text.
    return `${base} text-neutral-100 hover:bg-neutral-800`;
  }
  if (state.inHsk) {
    // In the HSK goal, not yet learned. Primary tap target.
    return `${base} bg-amber-500/15 text-neutral-100 hover:bg-amber-500/25`;
  }
  if (state.hasDict) {
    // Out of HSK but a CEDICT lookup is available — dimmer so it
    // doesn't compete with the words you're actually tracking.
    return `${base} bg-amber-500/5 text-neutral-200 hover:bg-amber-500/15`;
  }
  // No dictionary at all; render as plain prose.
  return `${base} text-neutral-100`;
}

export function tokenStateFrom(
  token: { vocab_id: string | null; cedict?: unknown },
  progress: Record<string, ProgressRow>,
  isActive: boolean,
): TokenState {
  const inHsk = !!token.vocab_id;
  const status = token.vocab_id
    ? (progress[token.vocab_id]?.status ?? null)
    : null;
  const hasDict = inHsk || !!token.cedict;
  return { inHsk, hasDict, status, isActive };
}
