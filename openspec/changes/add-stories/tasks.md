# Tasks

## 1. Source dataset
- [ ] 1.1 Clone `https://github.com/lbm364dl/graded-readers` to
      `~/.cache/graded-readers/` (owner's Mac only)
- [ ] 1.2 Inspect `content.json` structure; document shape in a
      comment at top of the import script
- [ ] 1.3 Confirm licence is permissive enough to redistribute the
      transformed JSON

## 2. Shared tokenize helper
- [ ] 2.1 Refactor
      `scripts/lib/transcribe-and-tokenize.mjs` to expose a pure
      `tokenizeChinese(text)` helper that does jieba + vocab +
      CEDICT resolution without touching whisper
- [ ] 2.2 Add unit smoke: call on known phrase, check tokens

## 3. Import script
- [ ] 3.1 Write `scripts/import-stories.mjs`:
      - `--only-hsk=1,2,3` filter
      - `--limit=N` cap total imported stories
      - Reads raw readers, filters to HSK 1-3
      - Tokenizes paragraphs, resolves vocab/CEDICT
      - Computes `out_of_level_pct`
      - Infers section (substring match against sections.json)
      - Writes `data/stories/<id>.json` + `data/stories.index.json`
- [ ] 3.2 Add `--dry-run` that reports only counts/coverage
- [ ] 3.3 Run `--only-hsk=1 --limit=10 --dry-run` and inspect output

## 4. Gallery route
- [ ] 4.1 Create `src/routes/Stories.tsx`:
      - Loads `data/stories.index.json` (static import)
      - HSK + section filter chips
      - Grouped by section headings
- [ ] 4.2 Create `src/stories/StoryCard.tsx` with HSK badge, word
      count, out-of-level badge

## 5. Reader route
- [ ] 5.1 Create `src/routes/StoryReader.tsx`:
      - Dynamic fetch of `data/stories/<id>.json` via
        `import.meta.glob`
      - Paragraph layout
      - Press-and-hold tokens → WordPopup
- [ ] 5.2 Set `stories.read.<id>` on mount
- [ ] 5.3 `useStoriesRead` hook mirroring `useFeedStars`

## 6. Nav + Home
- [ ] 6.1 Add `/stories` and `/stories/:id` routes to `App.tsx`
- [ ] 6.2 Add "Stories" NavLink to Layout
- [ ] 6.3 Add Stories dashboard card to Home with count badge

## 7. Smoke
- [ ] 7.1 Import 10 HSK-1 stories
- [ ] 7.2 Load gallery, filter by section, open a story
- [ ] 7.3 Tap unknown word → CEDICT popup; mark known → card dims
      everywhere (library, video, stories)
- [ ] 7.4 iPhone Safari check on reader + popup

## 8. Deploy
- [ ] 8.1 Commit import script + generated stories + routes
- [ ] 8.2 Push; verify GH Pages serves /stories
