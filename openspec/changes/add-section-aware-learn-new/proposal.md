# add-section-aware-learn-new

**Status:** backlog (not yet implemented)

## Why

Current "Learn 10 new" just takes the next 10 unlearned words in
file order (which is HSK-level sorted: HSK 1 first, then HSK 2, etc.).
This produces incoherent sessions — cards 1-10 of a new session might
span `numbers`, `family`, `body`, `food` all in one go, which hurts
retention because the words don't reinforce each other.

Owner wants sessions grouped by section so a new-learning batch is
thematically coherent. Reviewing 10 food words together is much more
useful than 10 scattered across 8 sections.

## What changes

One capability touched:

- **flashcards.buildQueue** — the `new` mode gains section-cohesion.

Algorithm change:

1. Find the earliest-HSK-level unlearned word (same as today — this is
   the **anchor**).
2. Note its section.
3. Fill the remaining 9 slots with the next 9 unlearned words
   **belonging to that same section**, preferring same HSK level
   first, then stepping up if the section is sparse at the anchor's
   level.
4. If fewer than 10 unlearned words exist in that section anywhere,
   fall back to the current behavior for the remaining slots (next
   unlearned anywhere, in HSK order).

Result: a "Learn 10 new" session for a learner halfway through
HSK 1 would introduce something like the next food word and 9 more
food words, rather than a random sample across sections.

## Features (v1 scope)

1. New mode behavior above, default `limit` stays 10.
2. The Home dashboard button copy updates subtly to reflect the
   coherence, e.g. "Learn 10 new · food" instead of
   "Learn 10 new · 1,524 unseen". Shows the anchor section.
3. If the anchor section is saturated (fully learned), the next
   anchor steps to the next available unlearned word in HSK order —
   which will be in a different section — and the session aligns
   with that section instead.
4. Review tile for "Learn N new" on `/review` likewise shows the
   predicted section.

## Out of scope

- Introducing a new SM-2 field or review mode.
- Changing how due cards are built (`kind: "due"`, `kind: "starred"`,
  `kind: "section"`).
- Owner-adjustable "new session size" (stays 10).
- Progress pacing across sections (e.g. "finish food before moving on
  to drinks") — that's a separate change if wanted.

## Stretch goals

- **Session preview** — show the first 3 words before starting so the
  owner knows what section they're committing to.
- **Skip this section** — button on Home that reruns with the next
  section's anchor if owner doesn't feel like that theme today.
- **New session size preference** — remember a preferred `limit`
  (5 / 10 / 20).

## Modularity constraints

- Edit only `src/review/queries.ts` for the algorithm.
- `src/review/sm2.ts` and `src/review/session.ts` untouched.
- `src/data/*` untouched.
- Add a thin new export (`predictedAnchorSection(vocab, progress)`)
  so UI can display the section label without re-running `buildQueue`.

## Third-party services

None. Pure client-side logic.
