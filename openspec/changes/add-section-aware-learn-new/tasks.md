# Tasks

## 1. Algorithm
- [ ] 1.1 Add `predictedAnchor(vocab, progress)` helper to
      `src/review/queries.ts`. Returns
      `{ id, section, hskLevel } | null`.
- [ ] 1.2 Rewrite the `case "new"` branch in `buildQueue` per spec:
      anchor → same-section fill → file-order fallback → cap at
      `limit`.
- [ ] 1.3 Unit coverage (ad-hoc, no test harness exists yet):
      hand-run on current vocab + a fake progress snapshot where
      half of food is learned, verify queue is still coherent.

## 2. UI
- [ ] 2.1 `src/routes/Home.tsx` — read `predictedAnchor` and show
      section in the "Learn 10 new" button.
- [ ] 2.2 `src/routes/Review.tsx` — same for the "Learn 10 new"
      tile.
- [ ] 2.3 Disabled / empty state when `predictedAnchor === null`.

## 3. Verify
- [ ] 3.1 Reload site, start a fresh new-session, inspect card order
      → should be same-section after the anchor.
- [ ] 3.2 Mark that whole section as learned; new-session anchor
      should advance to the next section.
