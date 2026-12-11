# chinese

Personal Chinese learning site for one user studying HSK 3.

- Primary: SM-2 flashcards for HSK 1–3 (~978 words).
- Reach: TikTok-style subtitled-shorts feed; AI-generated stories.
- Hosted on GitHub Pages. Progress + enrichment sync via a Google
  Apps Script bound to a private Google Sheet.

Plan lives in [`PLAN.md`](./PLAN.md). Spec-driven work is tracked
via OpenSpec in [`openspec/`](./openspec/).

## Dev

Requires Node 22+ (see `.nvmrc`).

```bash
nvm use
npm install
npm run dev
```

## Data

- `data/vocab.json` — base vocab for HSK 1–3. Regenerate with
  `node scripts/extract-seed.mjs` (requires sibling checkout of
  [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary)).
- `data/sections.json` — fixed theme vocabulary used for section tags.
- Enrichment (breakdowns + example sentences) and progress (SRS state)
  live in a Google Sheet, not in the repo.

## Attribution

Base vocab derived from
[drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary)
(MIT).

## License

MIT
