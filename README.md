# chinese

Personal Chinese learning site for one user studying HSK 3.

- Primary: SM-2 flashcards for HSK 1–3 (~2,227 words).
- Also: subtitled Chinese shorts feed (`/feed`), saved videos (`/video`),
  per-word tap-to-define with CEDICT.
- Hosted on GitHub Pages. Progress syncs via a Google
  Apps Script bound to a private Google Sheet. The site opens with a
  login popup: pick a profile (Timo, Shay, Demo, or a custom backend
  URL) and enter its password.

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for a map of the pipelines,
static data files, frontend layout, and the Sheets backend.

## Dev

Requires Node 22+ (see `.nvmrc`).

```bash
nvm use
npm install
npm run dev
```

## Data

- `data/vocab.json` — 2,227 HSK 3.0 L1–3 entries. Regenerate with
  `node scripts/extract-seed.mjs` (requires sibling checkout of
  [krmanik/HSK-3.0](https://github.com/krmanik/HSK-3.0) at `../HSK-3.0`).
- `data/sections.json` — fixed theme vocabulary used for section tags.
- `data/sentences.json` — one example sentence per vocab entry,
  imported from
  [no7z/hsk-sentences-audio](https://github.com/no7z/hsk-sentences-audio).
  Regenerate with `node scripts/import-sentences.mjs` (requires
  sibling checkout at `../hsk-sentences-audio`).
- Section tags populated once via `node scripts/tag-sections.mjs`
  (needs `ANTHROPIC_API_KEY` in env).
- Breakdowns (meaning/sound components, memory hook) and SRS progress
  live in a Google Sheet, not in the repo.

## Attribution

- Base vocab: [krmanik/HSK-3.0](https://github.com/krmanik/HSK-3.0)
  (MIT code, CC BY 4.0 corpus).
- Example sentences: [no7z/hsk-sentences-audio](https://github.com/no7z/hsk-sentences-audio)
  (MIT code, CC-BY-SA 4.0 data).

## License

MIT
