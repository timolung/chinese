# Tasks

## 1. Refactor shared pipeline
- [ ] 1.1 Extract whisper + jieba + CEDICT + vocab logic from
      `scripts/import-video.mjs` into
      `scripts/lib/transcribe-and-tokenize.mjs`
      with a single `buildCaptionsForYoutubeId(id, outPath)` entry point
- [ ] 1.2 Update `import-video.mjs` to use the shared helper
- [ ] 1.3 Re-run owner's existing library video to prove the refactor
      produces identical output

## 2. Channel allowlist
- [ ] 2.1 Commit `data/feed-channels.json` seeded with 9 verified
      channels: @YoyoChinese, @MandarinClick, @DadaMandarinChinese,
      @jiayouchinese2023, @ChineseZeroToHero,
      @PeppaPigChineseOfficial, @DWAtaiwan, @AmandaTastes, @tsaiaga
      (all probed live Dec 2026)
- [ ] 2.3 Commit empty `data/feed.json` as `[]`
- [ ] 2.4 Document the format in a comment at top of `feed-channels.json`

## 3. Feed refresh script
- [ ] 3.1 Write `scripts/refresh-feed.mjs`:
      - Loads `feed-channels.json`
      - For each enabled channel, runs yt-dlp `--flat-playlist`
        against `/@handle/shorts` and `/@handle/videos`
      - Fetches yt-dlp JSON to get duration; filters `<= 300s`
      - Dedupes against existing feed.json and videos.json
      - For each new (up to `max_per_refresh` per channel), calls
        the shared helper
      - Appends to feed.json with section inferred from title
      - Prunes feed.json to 50 entries; deletes captions of pruned
        entries unless also in videos.json
- [ ] 3.2 Add `--dry-run` flag that lists would-import URLs without
      running whisper
- [ ] 3.3 Local test run from owner's Mac with 1 channel and
      `max_per_refresh: 1` before CI

## 4. GitHub Actions workflow
- [ ] 4.1 Write `.github/workflows/refresh-feed.yml`:
      - `on: schedule: cron 0 8 * * *` (daily 02:00 CDT = 08:00 UTC)
      - `on: workflow_dispatch:`
      - ubuntu-latest runner
      - Steps: checkout, setup-node, install yt-dlp + ffmpeg +
        whisper.cpp via apt + manual build if needed, restore
        whisper-model cache, run refresh-feed.mjs, commit + push
- [ ] 4.2 Cache key: `whisper-ggml-medium-v1`
- [ ] 4.3 Grant workflow `contents: write` permission in YAML
- [ ] 4.4 Dry-run the workflow with `workflow_dispatch` before first
      scheduled run

## 5. /feed route
- [ ] 5.1 Create `src/routes/Feed.tsx`
- [ ] 5.2 Create `src/feed/FeedItem.tsx` — single entry, reuses
      YouTubePlayer + CurrentCueStrip + WordPopup
- [ ] 5.3 Implement vertical CSS scroll-snap on the outer container
- [ ] 5.4 Intersection observer: when an entry enters the viewport,
      autoplay (muted) its player; when it leaves, pause
- [ ] 5.5 Audio behavior per Audio Behavior requirement:
      - Default to muted on first mount (iOS rule)
      - Overlay "🔈 Tap to unmute"
      - On tap: unmute all current + future players, store
        `feed.mutedPref: "off"` in localStorage
      - Persistent 🔊/🔇 toggle fixed bottom-right
- [ ] 5.6 Lazy-mount players — mount within 1-entry radius of the
      visible entry, unmount beyond, to cap concurrent iframes
      (performance: iPhone struggles with >3 YouTube iframes)
- [ ] 5.7 Star-to-library control on each entry; writes to
      `data/videos.json` through the Apps Script progress writer
      pattern (or future API)

## 6. Nav + Home
- [ ] 6.1 Add `/feed` route to `src/App.tsx`
- [ ] 6.2 Add "Feed" NavLink to `Layout.tsx` after "Watch"
- [ ] 6.3 Add Feed card to Home dashboard with "<N> new this week" count

## 7. Dev / smoke tests
- [ ] 7.1 Run `refresh-feed.mjs` locally with 1 channel
- [ ] 7.2 Verify feed.json shape + captions created
- [ ] 7.3 Load `/feed` in Vite dev, scroll between entries, tap words
- [ ] 7.4 Verify starring an entry adds it to `/video` list
- [ ] 7.5 iPhone Safari check: scroll-snap works, autoplay rule OK,
      star/tap targets ≥44pt

## 8. Deploy
- [ ] 8.1 Commit everything, push, verify GH Pages serves /feed
- [ ] 8.2 Manual-trigger the workflow once, verify it commits
- [ ] 8.3 Let the next scheduled run happen; verify content appears
