# Tasks

## 1. Import pipeline (offline, zero API)
- [ ] 1.1 Verify `yt-dlp` is installed locally (`which yt-dlp`);
      if not, prompt owner to `brew install yt-dlp`
- [ ] 1.2 Download whisper.cpp + `ggml-large-v3.bin` model once
      to `~/.cache/whisper-cpp/` (document in README)
- [ ] 1.3 Add `nodejieba` to devDependencies
- [ ] 1.4 Write `scripts/import-video.mjs`:
      - Accepts `<youtube_url> --section=<name> --title-en="..."`
      - Pulls `youtube_id`, title, duration via oEmbed
      - Uses yt-dlp to extract 16kHz WAV audio to a temp file
      - Runs whisper.cpp with `--language zh --word-thold 0.01`
        and parses JSON output for per-word timestamps
      - Re-tokenizes the whisper text with jieba so the tokens
        align with HSK vocabulary granularity (whisper tends to
        emit character-by-character)
      - Resolves each token against `data/vocab.json` by exact
        simplified match → attaches `vocab_id` (or null)
      - Interpolates character timestamps across each word's
        whisper `[start, end]` span
      - Writes `data/captions/<video_id>.json`
      - Appends entry to `data/videos.json`
- [ ] 1.5 Add `--dry-run` mode (prints cues without writing)
- [ ] 1.6 Import 3 seed videos (owner picks) and spot-check
      tokenization + vocab-id resolution

## 2. Caption data shape
- [ ] 2.1 Commit an empty `data/videos.json` as `[]`
- [ ] 2.2 Commit `data/captions/.gitkeep`
- [ ] 2.3 Add JSON schema file `data/captions.schema.json`
      matching the spec's cue shape
- [ ] 2.4 Add a build-time check (`scripts/validate-videos.mjs`)
      that the schema matches every captions file

## 3. Gallery route
- [ ] 3.1 Add `/video` route to `src/App.tsx` (one line)
- [ ] 3.2 Create `src/routes/Video.tsx` — reads
      `data/videos.json`, groups by section, renders cards
- [ ] 3.3 Create `src/ui/VideoCard.tsx` — thumbnail, titles,
      HSK-floor badge, duration
- [ ] 3.4 Create `src/ui/SectionChips.tsx` IF a matching component
      doesn't already exist in Library; if it does, hoist and reuse
- [ ] 3.5 Add a Home dashboard card linking to `/video` with the
      total video count

## 4. Player route
- [ ] 4.1 Add `/video/:id` route to `src/App.tsx`
- [ ] 4.2 Create `src/routes/VideoPlayer.tsx` — top-level layout
- [ ] 4.3 Create `src/video/YouTubePlayer.tsx` — minimal
      IFrame-API wrapper: loads YT iframe_api script once (idempotent),
      mounts a `<div>` with `new YT.Player()`, exposes
      `onTimeUpdate(cb)` via `setInterval(getCurrentTime, 100)`,
      `play()`, `pause()`, cleans up on unmount
- [ ] 4.4 Create `src/video/CueList.tsx` — renders the cue array,
      auto-scrolls the current cue into view
- [ ] 4.5 Create `src/video/CueRow.tsx` — renders zh (tokenized) +
      pinyin + en, applies `.current` style, applies known-dim

## 5. Tap-word popup
- [ ] 5.1 Create `src/video/WordPopup.tsx`:
      - Modal-style (iPhone-safe: no `<dialog>`; use a fixed
        overlay + tap-outside)
      - Uses `useVocab`, `useEnrichment` for content
      - Embeds `BreakdownPanel`, `ExamplePanel`, `CardActions`
      - Pauses player on open, resumes on close
- [ ] 5.2 Wire token taps in `CueRow.tsx` to open the popup with
      `vocab_id`
- [ ] 5.3 Verify "mark known" updates the cue token style
      immediately (no reload)

## 6. Mobile polish
- [ ] 6.1 Verify iPhone Safari layout at 390×844 (iPhone 15 size):
      player above, cue list scrolls below without scrolling the
      player out of view (sticky player header)
- [ ] 6.2 Verify tap targets ≥ 44pt per Apple HIG
- [ ] 6.3 Verify popup is reachable one-handed on iPhone 15

## 7. Isolation audit
- [ ] 7.1 Diff-check: `git diff main -- src/review/` SHALL be empty
- [ ] 7.2 Diff-check: `src/data/useProgress.ts`,
      `src/data/useVocab.ts` SHALL have only additive exports (no
      renames, no signature changes)
- [ ] 7.3 Confirm `Library.tsx`, `Review.tsx`, `ReviewSession.tsx`
      touched only to add navigation links, not to re-plumb state

## 8. Deploy + smoke test
- [ ] 8.1 Build locally, verify no TypeScript errors
- [ ] 8.2 Push, verify GitHub Pages deploys
- [ ] 8.3 On iPhone Safari: load `/video`, play first video, tap
      a word, mark known, verify Google Sheet reflects the write
      within 2s

## 9. Documentation
- [ ] 9.1 Add a `## Video import` section to project `README.md`
      explaining `scripts/import-video.mjs` usage
- [ ] 9.2 Update `openspec/config.yaml` context block if needed
      (likely just append "+ video module" to the project summary)
