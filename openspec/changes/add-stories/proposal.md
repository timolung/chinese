# add-stories

**Status:** backlog (not yet implemented)

## Why

Flashcards + video cover drill + comprehensible-input listening.
Reading practice at HSK-appropriate difficulty is the third pillar,
and the only one currently missing from the site.

Owner wants: a collection of graded Chinese stories, tagged by HSK
level **and** by section where possible, so the learner can read
10 cooking stories at HSK 2 and reinforce exactly what the flashcard
deck is teaching them. Same tap-a-word lookup pattern as video:
press-and-hold → pinyin + English from `vocab.json` + CEDICT, close +
mark known.

## Content source (research done; not final until implementation)

**Primary candidate — [lbm364dl/graded-readers](https://github.com/lbm364dl/graded-readers)**
- MIT-ish license
- 90 readers × 1,113 chapters × 1.4M characters, HSK 1-6 graded
- `content.json` (~3.9 MB) + dictionaries + etymology JSON
- Prior research instance validated this is the cleanest open data
  for the goal. Owner previously agreed (per `HANDOFF.md`) to drop it
  in as the source.

**Backup / supplemental candidates**
- [HSKStory](https://hskstory.com) — 200+ graded stories, HSK 1-9,
  audio + pinyin. "Free to start" (freemium). Not a dataset but a
  scrape target if lbm364dl is insufficient. Risk: ToS.
- [Pinyora](https://pinyora.com/stories/) — 102 free graded stories,
  HSK 1-6, per-word pinyin. Not a public dataset.
- [ioChinese](https://www.iochinese.com/) — free graded stories +
  HSK 3.0 dict. Not a public dataset.

**Ship v1 using lbm364dl/graded-readers only**, defer the others as
stretch sources if content coverage proves thin in HSK 1-2.

## What changes

Introduces one new capability:

- **stories** — a `/stories` route with a filterable gallery (by HSK
  level and by section) and a `/stories/:id` reader with tap-to-
  define, shared with video's WordPopup.

Data additions (local, committed):

- `data/stories/` — one JSON per story, `<story_id>.json`:
  ```
  {
    "id":            string,
    "title_zh":      string,
    "title_en":      string | null,
    "hsk_level":     1 | 2 | 3,         // v1 restricts to HSK 1-3
    "section":       string,            // owner's sections.json label, or "stories"
    "source":        "graded-readers",
    "source_ref":    string,            // original reader/chapter id
    "paragraphs": [
      {
        "tokens": [
          { "text": string, "vocab_id": string | null, "cedict"?: {...} }
        ]
      }
    ]
  }
  ```
- `data/stories.index.json` — array of `{ id, title_zh, title_en,
  hsk_level, section, source, word_count, out_of_level_pct }`.
  Used by the gallery; keeps individual story files out of the
  critical load.

Script additions:

- `scripts/import-stories.mjs`:
  1. Clone/download `lbm364dl/graded-readers` once to
     `~/.cache/graded-readers/`
  2. For each reader/chapter at HSK 1-3, parse the text
  3. Tokenize with jieba (reuse `scripts/lib/transcribe-and-tokenize`
     helpers' vocab + CEDICT resolution, factored out if needed)
  4. Compute `out_of_level_pct` = fraction of tokens above the story's
     HSK level that aren't in CEDICT either
  5. Assign section: scan the text for section-label mentions
     (same rule as feed auto-import), fall back to `"stories"`
  6. Write `data/stories/<id>.json` + append to index
  7. Owner approves the import list interactively

Site routes:

- `/stories` — gallery grouped by section, filters by HSK level and
  section. Each card shows title, HSK badge, word count, and
  `out_of_level_pct` (lower is easier for the stated level).
- `/stories/:id` — story reader. Paragraphs render with each token as
  a tappable span. Tap = same WordPopup as video, same
  `CardActions` for star + known.

Home dashboard: "Stories" card linking to `/stories`.

Nav: "Stories" link.

## Features (v1 scope)

1. Gallery route, HSK level filter chips (1/2/3), section filter
   chips, sorted by HSK level then by `out_of_level_pct` ascending.
2. Reader route with tap-to-define, known-word dimming.
3. Progress tracking on stories is **minimal** — a story that was
   opened at least once is marked "read" in localStorage. No per-
   word tracking of story-specific state.
4. Import script runs locally (owner's Mac), writes static JSON.
   No runtime generation; no backend changes.

### Section inference quality bar

- v1 accepts "general categorization works" (owner's words). Every
  story gets a section label but it may be `"stories"` for stories
  that don't match any section keyword. Section assignment is best-
  effort, NOT guaranteed thematic coherence.
- Stretch (below): proper per-story keyword classifier.

### Difficulty-level filtering

- Each story has a precomputed `out_of_level_pct` field.
- Gallery can sort/filter stories to minimize this metric.
- Spec wording: "a story labeled `cooking HSK 2` should have as few
  words above cooking-HSK-2 as possible" — achievable by sort, not by
  guarantee (we can't rewrite source text). Showing the ratio lets
  the owner pick the cleanest stories at their level.

## Out of scope

- **Audio playback of stories.** Owner wants reading, not listening-
  while-reading. If audio is wanted later, that's a separate change
  (would need TTS or sourced audio).
- **Owner-authored stories.** No in-site editor.
- **Translation per-sentence.** Only word-level translations.
- **Story recommendation.** Static filterable gallery, no
  "stories you might like".
- **SRS of story-specific items.** Stories reuse the vocab + progress
  store; no separate story-SRS.
- **Live-syncing from upstream dataset.** One-shot import by owner.
  Re-run script when upstream updates.

## Stretch goals

- **Classifier for better section tags** — tiny LLM pass (local
  Haiku-level, or `nodejieba` + keyword scoring) to tag stories by
  theme more accurately than substring match.
- **Known-vocab ratio badge** per story, similar to video feed. Shows
  the owner "you know 87% of this story's words already" — perfect
  comprehensible-input territory.
- **Dual view** — tap a paragraph to reveal its English translation
  (if lbm364dl ships translations). Collapsed by default.
- **Supplemental sources** — HSKStory / Pinyora / ioChinese scraping,
  if lbm364dl's HSK 1-2 coverage is thin. Each would be its own
  change proposal for licensing diligence.
- **Font sizing + reading preferences** — owner-adjustable text size,
  line spacing, dark-mode toggle for reader.

## Modularity constraints

- New routes under `src/routes/Stories.tsx`, `src/routes/StoryReader.tsx`.
- New components under `src/stories/`.
- Reuses `WordPopup`, `CardActions`, `BreakdownPanel`, `ExamplePanel`.
- Reuses `useVocab`, `useEnrichment`, `useProgress` additively (no
  new backend tabs).
- `scripts/lib/transcribe-and-tokenize.mjs` — refactor to expose a
  tokenize-only path (no whisper, no YouTube) so stories can reuse
  the vocab + CEDICT resolution.
- No edits to `src/review/*` or video modules.

## Third-party services

| Service | Tier | Role | Cost |
|---|---|---|---|
| lbm364dl/graded-readers | Free (MIT-ish) | Source dataset | $0 |
| nodejieba (import) | Free | Tokenization | $0 |
| CEDICT | Free | Dictionary fallback | $0 |

**Zero API spend.** No LLM calls, no cloud transcription.

## Open questions (decide at implementation time)

1. **How many stories to import.** All HSK 1-3 from lbm364dl might
   be hundreds. Ship with 20-30 best-coverage ones? Owner picks?
2. **Section inference threshold.** If a story matches multiple
   sections, pick first, or weight by keyword count?
3. **Reader UX details.** Full-width text or capped line length?
   Pagination or long scroll? Serif/sans font?
