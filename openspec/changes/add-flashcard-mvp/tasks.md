# Tasks

## 1. Repo scaffolding
- [ ] 1.1 Scaffold Vite + React + TS + Tailwind at repo root
- [ ] 1.2 Configure hash router and base path for GitHub Pages
- [ ] 1.3 Add GitHub Actions workflow that builds and deploys on push to `main`
- [ ] 1.4 Add `.gitignore`, `README.md`, LICENSE (MIT)
- [ ] 1.5 Add `.nvmrc` pinning Node 22

## 2. Base vocab (data/vocab.json)
- [ ] 2.1 Write `scripts/extract-seed.mjs` — reads
      `../complete-hsk-vocabulary/complete.json`, filters to
      `newest-1/2/3`, emits `data/vocab.json` with only
      `id, simplified, pinyin, english, hsk_level`
- [ ] 2.2 Commit `data/sections.json` (fixed theme vocabulary)
- [ ] 2.3 Write `scripts/tag-sections.mjs` — Claude pass assigning one
      `section` tag per entry; writes back into `data/vocab.json`
- [ ] 2.4 Verify counts (~978) and commit

## 3. Enrichment pipeline (batched, 150 per batch)
- [ ] 3.1 Write `scripts/plan-batches.mjs` — produces
      `data/batch-plan.json` ordered by HSK level then frequency
- [ ] 3.2 Write `scripts/enrich-batch.mjs` — generates
      `breakdown_json`, `example_zh`, `example_pinyin`, `example_en`
      for one batch; POSTs rows to the Apps Script `enrichment`
      endpoint with the write password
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
- [ ] 4.3 Store SHA-256 hash of the write password in script properties
      (`WRITE_PWD_HASH`); constant-time compare on POST
- [ ] 4.4 Implement rate limit: counter per IP prefix in script
      properties; 5 failed in 15 min → 429 for 15 min
- [ ] 4.5 Deploy as web app ("Execute as me", "Anyone")
- [ ] 4.6 Commit `.env.example` with `VITE_SHEETS_URL`; ignore `.env.local`
- [ ] 4.7 Document deploy steps in `README.md`

## 5. Client sync
- [ ] 5.1 `useVocab()` — loads `data/vocab.json` once, caches in
      module memory
- [ ] 5.2 `useEnrichment()` — fetches enrichment via Apps Script
      (public GET), mirrors to IndexedDB, reconciles on load
- [ ] 5.3 `useProgress()` — fetches progress (public GET), mirrors to
      IndexedDB, debounced per-row writes
- [ ] 5.4 Write-password modal — prompts only when a write is pending
      and `localStorage.write_password_v1` is absent
- [ ] 5.5 On 401, clear `localStorage.write_password_v1` and re-prompt
- [ ] 5.6 Join at render time: `(vocab, enrichment, progress) → Card`

## 6. flashcards
- [ ] 6.1 Define `Vocab`, `Enrichment`, `Progress`, `ReviewSession` types
- [ ] 6.2 Implement SM-2 scheduler with Again/Hard/Good/Easy
- [ ] 6.3 Build `/review` page with card flip animation
- [ ] 6.4 Mode selector: all / starred / unlearned / by section
- [ ] 6.5 Breakdown panel with meaning/sound component rendering
- [ ] 6.6 Example sentence with pinyin + english toggle
- [ ] 6.7 Session summary (reviewed, correct, due tomorrow)
- [ ] 6.8 Feature flag `review.algo` with `sm2` default,
      `simple` fallback
- [ ] 6.9 "(breakdown pending)" / "(example pending)" placeholders
      for not-yet-enriched cards

## 7. library
- [ ] 7.1 `/library` paginated list (page size ~50; prev/next + page
      jumper). Virtualization optional if pagination is in place.
- [ ] 7.2 Filters are **combinable (AND)** across all facets:
      - HSK level (1 / 2 / 3, multi-select)
      - section (one or more theme tags)
      - status (new / learning / learned, multi-select)
      - starred (yes / no / any)
      Example: tag "time" + HSK 1 shows only HSK 1 words tagged time.
      Filter state persists in the URL hash so links are shareable.
- [ ] 7.3 Result count + "clear filters" button visible at all times.
- [ ] 7.4 `/word/:id` detail view (done in review-UI cut; keep).
- [ ] 7.5 Star toggle + "mark learned" button on both list rows and
      the word detail page.

## 8. Ship
- [ ] 8.1 Deploy site to `https://timolung.github.io/chinese/`
- [ ] 8.2 End-to-end check: load site → view cards → first write
      prompts for password → subsequent writes silent → clearing
      localStorage re-prompts
- [ ] 8.3 Archive OpenSpec change
