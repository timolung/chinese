// Shared visual treatment for a single Chinese word token in reader
// surfaces (story paragraphs, video caption strip). Both feature
// folders import this instead of duplicating the className logic so
// the two surfaces never drift apart.
//
// Signal design: known words read like normal body text (full white,
// no decoration). In-HSK words you haven't learned yet get a subtle
// amber tint so the eye lands on them without fighting the baseline
// typography. CEDICT-only words (proper nouns, names) render as plain
// text — they're still tappable for a lookup but they can't be marked
// known, so tinting them would signal "learn this" at something the
// user can't actually track. The currently-tapped token wins an
// attention-grabbing sky accent.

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
  const base = "rounded-sm px-0.5 transition-colors duration-150";
  if (state.isActive) {
    return `${base} bg-accent-bg text-accent-fg`;
  }
  const known = state.status === "learned";
  if (known) {
    // Nothing to signal — read it like normal text.
    return `${base} text-text hover:bg-surface-raised`;
  }
  if (state.inHsk) {
    // In the HSK goal, not yet learned. Primary tap target — warm
    // sand highlight so the eye lands on learnable words.
    return `${base} bg-[var(--highlight)]/15 text-text hover:bg-[var(--highlight)]/25`;
  }
  if (state.hasDict) {
    // Out of HSK but a CEDICT lookup is available. Tappable, but
    // not part of the learning goal — read it like normal prose.
    return `${base} text-text hover:bg-surface-raised`;
  }
  // No dictionary at all; render as plain prose.
  return `${base} text-text`;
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
