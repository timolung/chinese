# Chinese Learning Site — Plan

Personal HSK 3 learning site. Primary feature: a better flashcard
experience than Anki for one user who already knows ~700 words.

## Scope

### MVP — Phase 1: Flashcards
- Site itself is public (no login gate).
- Vocab pool: HSK 3.0 levels 1–3 (~978 words), seeded from
  [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary).
- Flashcard review with full SM-2 spaced repetition (fall back to
  simple queue + self-rating if SM-2 implementation stalls).
- Review modes: all / starred / unlearned / by section.
- Browse library with filters (level, section, starred, learned).
- Word detail view with component breakdown and example sentence.
- Progress state (starred, learned, SRS counters) and enrichment
  edits persisted to Google Sheets via a Google Apps Script web app.

### Reach — Phase 2: Reading mode
- `/read` route with graded readers sourced from
  [lbm364dl/graded-readers](https://github.com/lbm364dl/graded-readers)
  (1.4M chars HSK 1–6 graded content, JSON).
- Tap-a-word popup showing pinyin + meaning + "mark learned" button,
  shared with the flashcard progress state.
- No translation API needed — the source corpus already ships English.

### Reach — Phase 3: Shorts feed
- Vertical video player with YouTube Shorts embeds (**must be in-site
  on mobile Safari**; Chrome-extension approaches can't run on the
  owner's iPhone).
- Overlay subtitles (zh + pinyin + en) from a curated list.
- Translation via DeepL free tier (500k chars/month) for subtitle
  authoring, not at runtime.

### Reach — Phase 4: Stories
- Pre-generate short stories from the owner's `learned` word list via
  Claude API, commit as JSON to the repo.
- Later: on-demand generation via the Apps Script backend.

## Non-goals
- Multi-user support, accounts, or any real authentication.
- Mobile apps. The SPA is responsive but web-only.
- Audio recording / pronunciation grading.

## Architecture

```
┌──────────────┐     HTTPS       ┌──────────────────────┐
│    Browser   │ ──────────────▶ │  GitHub Pages (SPA)  │
│  React + TS  │ ◀────────────── │  built with Vite     │
└──────┬───────┘                 └──────────────────────┘
       │
       │ fetch /data/vocab.json on load (immutable base)
       ▼
┌──────────────────────────────────┐
│  repo: data/vocab.json           │
│  id, simplified, pinyin,         │
│  english, hsk_level, section     │
└──────────────────────────────────┘

       │ fetch enrichment + progress via Apps Script
       │ Authorization: X-Site-Token
       ▼
┌──────────────────────────────────┐
│  Google Apps Script web app      │
│  actions: enrichment | progress  │
│  reads/writes bound sheet        │
└──────────────┬───────────────────┘
               │
               ▼
┌──────────────────────────────────┐
│  Google Sheet                    │
│  ├── enrichment: breakdowns +    │
│  │   example sentences           │
│  └── progress:   SRS state       │
└──────────────────────────────────┘
```

Local cache: IndexedDB mirrors enrichment + progress.
Writes are IndexedDB-first, then debounced POST to Apps Script.
Reads prefer local; reconcile on app load by `updated_at` /
`last_reviewed` timestamps.

## Tech stack

| Concern         | Choice                                        | Why                                                 |
| --------------- | --------------------------------------------- | --------------------------------------------------- |
| Framework       | Vite + React + TypeScript                     | Fast, ubiquitous, easy to deploy static.            |
| Styling         | Tailwind CSS                                  | No per-component CSS files; good design system.     |
| Routing         | React Router (hash mode)                      | GitHub Pages doesn't rewrite paths.                 |
| State           | Zustand                                       | Simple global store for review session + progress.  |
| Local storage   | IndexedDB via `idb`                           | Offline-first cache for enrichment + progress.      |
| Remote storage  | Google Sheets                                 | Human-editable; owner already uses sheets.          |
| Remote API      | Google Apps Script web app                    | No server to run; free; one deploy per spreadsheet. |
| Hosting         | GitHub Pages + Actions                        | Free, in-platform.                                  |
| Content gen     | Claude API, batched (150 words per batch)     | Cheap one-time cost; easy to pause and resume.      |

## Data model

### Base vocab — `data/vocab.json`

Immutable content, committed to the repo.

```ts
type Vocab = {
  id: string;             // stable, e.g. "hsk3-1-042"
  simplified: string;     // 吃
  pinyin: string;         // "chī" (tone-marked)
  english: string[];      // up to 3 meanings for brevity
  hsk_level: 1 | 2 | 3;   // from newest-N filter
  section: string;        // theme tag from data/sections.json
};
```

Explicitly dropped from the upstream HSK repo (owner request):
`traditional`, `frequency`, `pos`, `classifiers`, and alternate
transcriptions. `frequency` is used during authoring to order the
generation batches, then discarded.

### Enrichment — Google Sheet `enrichment`

Mutable, generated in batches, hand-editable.

```
id | breakdown_json | example_zh | example_pinyin | example_en | updated_at
```

`breakdown_json` is a serialized value of this shape:

```ts
type Breakdown = {
  kind: "picto" | "compound-meaning" | "compound-sound" | "uncertain";
  components?: Array<
    | { role: "meaning"; glyph: string; gloss: string }
    | { role: "sound"; glyph: string; pinyin: string;
        match: "exact" | "approx" | "lost" }
  >;
  hook: string;
  note?: string;
};
```

### Progress — Google Sheet `progress`

Mutable, one row per card touched by review.

```
id | starred | status | ease | interval_days | reps | due | last_reviewed | review_count | correct_count
```

- `status` ∈ `new | learning | learned`
- SM-2 fields: `ease` (default 2.5), `interval_days`, `reps`, `due`.

### Auth

No site-level login. Reads of enrichment and progress via Apps Script
are also public. The only secret is the **write password**:

- SHA-256 hash of the chosen password is stored in Apps Script script
  properties — **not** committed to the repo or shipped in the bundle.
- Clients send the raw password over HTTPS in `X-Write-Password`.
  Apps Script hashes incoming and constant-time compares.
- The browser prompts once per device. On the first successful write,
  the raw password is persisted to `localStorage` under
  `write_password_v1`. Subsequent writes are silent.
- On a 401, the client clears the cached password and re-prompts
  (handles password rotation).
- Apps Script rate-limits failed writes: 5 failures from one IP prefix
  in 15 minutes trigger a 15-minute lockout (429).

Protection relies on password entropy; use at least 12 random
characters (or ≥4 random dictionary words, e.g. diceware). Attackers
can only brute-force by making real POST requests, which the rate
limit throttles to ~20 attempts/hour — against a ≥60-bit password,
infeasible.

## Content generation pipeline (batched)

1. `scripts/extract-seed.ts` — reads
   `../complete-hsk-vocabulary/complete.json`, filters to
   `newest-1/2/3`, emits `data/vocab.json` with the minimum fields.
2. `scripts/tag-sections.ts` — Claude pass that assigns one `section`
   tag per entry from `data/sections.json`. Writes back to
   `data/vocab.json`.
3. `scripts/plan-batches.ts` — produces `data/batch-plan.json`
   (batches of 150, ordered by HSK level then frequency).
4. `scripts/enrich-batch.ts <N>` — generates `breakdown_json` +
   example for batch N, POSTs rows to the `enrichment` sheet,
   appends to `data/enrichment-progress.json`.
5. Spot-check batch N in the library UI; iterate as needed.
6. Repeat step 4 for subsequent batches when ready.

Resume: `enrich-batch.ts` reads existing sheet rows and skips
populated `id`s, so a failed or stopped run is safe to re-invoke.

Credits control: batches of 150 keep each run small (~$0.5–1 est.).
Owner can pause indefinitely between batches without losing work.

## Fallbacks

If building this site stalls or ends up more work than it's worth,
the fastest "actually usable on iPhone this week" paths are:

- **Anki iOS** ($25 App Store, OSS) with a community HSK 3.0 deck —
  no section progression, no breakdowns, but zero build. Good bridge
  while we build.
- **Self-host `s-mberli/hsknest`** on Fly.io / Railway free tier.
  Has FSRS + full HSK 3.0 + 3,000 sentences. AGPL. Lacks the
  component-breakdown feature that motivated building our own.

These are captured here so future-us doesn't forget the escape hatch.

## Feasibility and open risks

- **GitHub Pages + public repo:** required for free Pages hosting.
  No site secrets are stored in the bundle (the write-password hash
  lives in Apps Script, not the repo).
- **Apps Script quotas:** 6-min execution limit and ~20k URL fetches/
  day for consumer accounts. For one user these are not a concern.
- **SM-2:** ~50 lines of code; well-documented algorithm. Simple
  fallback behind a feature flag.
- **Content accuracy:** LLM-generated breakdowns can be wrong. The
  batch workflow lets you catch issues 150 words at a time.
- **HSK level ambiguity:** source has three schemas (`newest-N` =
  HSK 3.0, `new-N` = HSK 2.0, `old-N` = pre-2010). This plan uses
  `newest-1/2/3`. Switch is a one-line filter.

## Open spec work

Phase 1 is tracked as an OpenSpec change: `add-flashcard-mvp`.
See `openspec/changes/add-flashcard-mvp/`.
