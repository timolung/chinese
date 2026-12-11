# Tasks

## 1. Repo scaffolding
- [ ] 1.1 Scaffold Vite + React + TS + Tailwind at repo root
- [ ] 1.2 Configure hash router and base path for GitHub Pages
- [ ] 1.3 Add GitHub Actions workflow that builds and deploys on push to `main`
- [ ] 1.4 Add `.gitignore`, `README.md`, LICENSE (MIT)
- [ ] 1.5 Add `.nvmrc` pinning Node 22

## 2. Base vocab (data/vocab.json)
- [ ] 2.1 Write `scripts/extract-seed.ts` — reads
      `../complete-hsk-vocabulary/complete.json`, filters to
      `newest-1/2/3`, emits `data/vocab.json` with only
      `id, simplified, pinyin, english, hsk_level`
- [ ] 2.2 Commit `data/sections.json` (fixed theme vocabulary)
- [ ] 2.3 Write `scripts/tag-sections.ts` — Claude pass assigning one
      `section` tag per entry; writes back into `data/vocab.json`
- [ ] 2.4 Verify counts (~978) and commit

## 3. Enrichment pipeline (batched, 150 per batch)
- [ ] 3.1 Write `scripts/plan-batches.ts` — produces
      `data/batch-plan.json` ordered by HSK level then frequency
- [ ] 3.2 Write `scripts/enrich-batch.ts` — generates `breakdown_json`,
      `example_zh`, `example_pinyin`, `example_en` for one batch;
      POSTs rows to the Apps Script `enrichment` endpoint
- [ ] 3.3 Implement resume: script reads existing rows and skips
      already-populated `id`s
- [ ] 3.4 Run batch 1 (first 150 HSK-1 words), spot-check in UI
- [ ] 3.5 Run batches 2–N incrementally, one at a time
- [ ] 3.6 Track completion in `data/enrichment-progress.json`

## 4. Apps Script backend
- [ ] 4.1 Create new Google Sheet with `enrichment` + `progress` sheets,
      column headers as specified
- [ ] 4.2 Bind an Apps Script project; implement `doGet` / `doPost`
      with `action` routing (`enrichment`, `progress`)
- [ ] 4.3 Add `X-Site-Token` check from script properties
- [ ] 4.4 Deploy as web app ("Execute as me", "Anyone")
- [ ] 4.5 Commit `.env.example` with `VITE_SHEETS_URL` and
      `VITE_SHEETS_TOKEN`; ignore `.env.local`
- [ ] 4.6 Document deploy steps in `README.md`

## 5. auth-gate
- [ ] 5.1 Pick password; store SHA-256 hash in
      `src/config/password.ts`
- [ ] 5.2 Build `/login` route; constant-time compare on submit
- [ ] 5.3 Session flag in `sessionStorage`; route guard everywhere else
- [ ] 5.4 Show "this gate is cosmetic" disclaimer on login page

## 6. Client sync
- [ ] 6.1 `useVocab()` — loads `data/vocab.json` once, caches in
      module memory
- [ ] 6.2 `useEnrichment()` — fetches enrichment via Apps Script,
      mirrors to IndexedDB, reconciles on load
- [ ] 6.3 `useProgress()` — fetches progress, mirrors to IndexedDB,
      debounced per-row writes
- [ ] 6.4 Join at render time: `(vocab, enrichment, progress) → Card`

## 7. flashcards
- [ ] 7.1 Define `Vocab`, `Enrichment`, `Progress`, `ReviewSession` types
- [ ] 7.2 Implement SM-2 scheduler with Again/Hard/Good/Easy
- [ ] 7.3 Build `/review` page with card flip animation
- [ ] 7.4 Mode selector: all / starred / unlearned / by section
- [ ] 7.5 Breakdown panel with meaning/sound component rendering
- [ ] 7.6 Example sentence with pinyin + english toggle
- [ ] 7.7 Session summary (reviewed, correct, due tomorrow)
- [ ] 7.8 Feature flag `review.algo` with `sm2` default,
      `simple` fallback
- [ ] 7.9 "(breakdown pending)" / "(example pending)" placeholders
      for not-yet-enriched cards

## 8. library
- [ ] 8.1 `/library` virtualized table of all words
- [ ] 8.2 Filters: HSK level, section, starred, status
- [ ] 8.3 `/word/:id` detail view
- [ ] 8.4 Star toggle + "mark learned" button

## 9. Ship
- [ ] 9.1 Deploy site to `https://timolung.github.io/chinese/`
- [ ] 9.2 End-to-end check: login → review → star → progress persists
      across reload and across devices
- [ ] 9.3 Archive OpenSpec change
