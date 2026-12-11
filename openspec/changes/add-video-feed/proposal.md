# add-video-feed

## Why

The curated library (`add-video-shorts`) requires owner to manually
run `import-video.mjs` per video — fine for building a hand-picked
HSK-tagged study collection, bad for daily browsing. Owner wants a
**reels-style scroll surface** that auto-populates from trusted
Chinese channels, so discovery feels like opening TikTok but with
tap-to-define and known-word integration.

Explicit owner ask: "like a reels setup where I can just scroll and
it'll find a video. Only if I want curated beginner level do I go to
my library section."

Two surfaces, one back-end:

- **`/video` (existing)** — curated library. Owner-selected, section
  and HSK tagged. For "I want to study food vocab today" sessions.
- **`/feed` (new)** — autonomous reels feed. Zero per-video owner
  work. For "give me something to watch" sessions.

Both share the same caption format, same word-popup, same vocab/
enrichment/progress integration. The feed is not a replacement for
the library — it's a second entry point.

## What changes

Introduces one new capability:

- **video-feed** — a `/feed` route showing a vertical scroll of
  auto-imported videos, plus an offline refresh pipeline that polls
  a trusted channel allowlist weekly and commits new entries.

Data additions:

- `data/feed-channels.json` — owner-curated allowlist. Shape:
  `[{ handle: "@YoYoChinese", name: "YoYo Chinese", max_per_refresh: 3 }]`
  Owner edits once, forgets. 8–12 initial entries from the research
  shortlist (YoYo Chinese, Mandarin Click, Lazy Chinese, Chinese
  Zero to Hero, Grace Mandarin Chinese, Everyday Chinese, Dan Liao).
- `data/feed.json` — the active feed, sorted newest-first, capped at
  **50** videos. Older entries age out as new ones come in.
- `data/captions/<video_id>.json` — same schema as library. Feed and
  library entries share this directory; promoting a feed entry to
  the library doesn't move any files.

Script additions:

- `scripts/refresh-feed.mjs` — the autonomous importer. For each
  channel in the allowlist: list recent uploads via yt-dlp
  `/shorts` tab AND `/videos` tab (both); filter by `duration < 300s`
  and `not in feed.json or videos.json`; take up to
  `max_per_refresh` per channel; run the existing whisper + jieba +
  CEDICT pipeline; append to `feed.json`; prune to 50 entries.

Automation:

- `.github/workflows/refresh-feed.yml` — runs **daily** (02:00
  America/Chicago) and on manual `workflow_dispatch`. Installs
  yt-dlp + ffmpeg + whisper.cpp; caches the 1.4GB medium model in
  GitHub Actions cache; runs `refresh-feed.mjs`; if any new entries,
  commits and pushes (triggering GH Pages redeploy).

Site routes:

- `/feed` — new route, vertical snap-scroll player list. One video
  per viewport. Scroll down → next video autoplays. Tap a word → same
  WordPopup as `/video`.
- Home dashboard — new "Feed" card linking to `/feed`.
- Nav — add "Feed" link alongside "Watch".

Shared internals (no duplication):

- Reuses `src/video/YouTubePlayer.tsx`, `CurrentCueStrip.tsx`,
  `WordPopup.tsx`, `useCaptions.ts`, `types.ts` from
  `add-video-shorts`.
- Reuses `CardActions`, `BreakdownPanel`, `ExamplePanel`.

## Features (v1 scope)

1. `/feed` route — vertical snap-scroll list of the ≤50 feed entries,
   newest first.
2. Each entry fills the viewport: YouTube iframe at top, caption
   strip below. Same tap-to-pause-define UX as `/video/:id`.
3. Next/previous via vertical scroll with CSS `scroll-snap`.
   One entry visible at a time.
4. Autoplay next entry on scroll-into-view (iPhone Safari-safe:
   muted-autoplay starts, owner taps to unmute — standard iOS
   constraint).
5. Star button per feed entry (reuses `CardActions`-style control).
   Promotes to library: writes an entry into `data/videos.json`.
6. Section tagging on auto-import follows owner's "first section tag
   found in video title" rule, falling back to `"feed"` when no
   match. Section list comes from `data/sections.json`.
7. HSK floor defaults to `1` on all auto-imports (feed entries are
   watch-first, not study-first; the floor is cosmetic).
8. Channel allowlist is owner-editable JSON. Change propagates on
   next refresh run.
9. Manual re-trigger from GitHub UI (workflow_dispatch) for when
   owner wants an unscheduled refresh.

## Out of scope

- **Recommendation / personalization.** No "because you watched X" or
  scoring. Feed is reverse-chronological off the channel allowlist.
- **TikTok, Douyin, Bilibili sources.** YouTube only.
- **User-generated discovery.** Owner cannot add a one-off video to
  the feed from the site UI — if they find a video outside the
  allowlist channels, they import it to the library via
  `import-video.mjs`.
- **YouTube Data API.** Not needed — yt-dlp handles channel-tab
  listing. Avoids the API key + quota + billing-info surface.
- **Watch progress tracking.** No "mark as watched" — feed is
  infinite-stream; the point is browsing, not completion.
- **Per-video analytics or metrics.** No view counts, no ranking.
- **Comments, likes, social features.**

## Stretch goals (future changes)

- **Channel quality scoring** — if owner starts skipping a channel's
  videos within 5s repeatedly, auto-demote it (needs client-side
  watch tracking → separate change).
- **Per-section feed filter** — filter the scroll to feed entries
  tagged with a section (requires section tagging to be reliable).
- **Daily refresh** instead of weekly if channels prove active.
- **Known-word ratio badge** on each feed card ("82% known vocab" so
  owner can skip videos that are too hard).
- **Transcript-quality score** — skip auto-imports where whisper
  logs low confidence; defer those to manual import.
- **In-site "Add channel"** — a small form in Settings that writes
  back to `feed-channels.json` via Apps Script (would require
  extending the backend; out of v1).
- **RSS replacement** for yt-dlp listing — YouTube per-channel RSS
  feed is still public and more stable than scraping. Can migrate
  listing-step without touching import.

## Third-party services

| Service              | Tier  | Role                                     | Cost |
| -------------------- | ----- | ---------------------------------------- | ---- |
| yt-dlp (GH Action)   | Free  | Channel tab listing + audio download     | $0   |
| whisper.cpp (GH)     | Free  | Transcription (cached model)             | $0 (Actions free tier minutes) |
| GitHub Actions       | Free  | Scheduled runner + storage cache         | $0 (2000 min/mo on free plan) |
| GitHub Pages         | Free  | Static hosting                           | $0   |

**Actions minutes budget:** ~15 min/week for feed refresh =
~65 min/month. Well under the 2000/mo free limit.

**Zero API spend.** No YouTube Data API, no translation API, no
Whisper API. All transcription + lookup is local to the runner.

## Modularity constraints

- New files only in `src/feed/`, `src/routes/Feed.tsx`.
- `src/video/` (library) modules are imported, not modified.
- No edits to `src/review/*`, `useVocab`, `useProgress` beyond
  additive helpers.
- `scripts/import-video.mjs` stays owner-side (per-video). The new
  `scripts/refresh-feed.mjs` reuses its enrichment helpers by
  importing them, not by duplicating logic.
  (**Refactor task:** extract the whisper-jieba-vocab-cedict
  pipeline from `import-video.mjs` into
  `scripts/lib/transcribe-and-tokenize.mjs` so both scripts share
  it.)
- `data/videos.json` and `data/feed.json` are separate files. One is
  owner-written, one is action-written. No merge logic at runtime —
  the routes read whichever file they need.

## Decisions locked for v1

1. **Promote-to-library UX:** Auto. Starring a feed entry adds it to
   `data/videos.json` with the section inferred from title (same
   rule as autoimport) and sane defaults (`hsk_floor: 1`,
   `title_en: title_zh`). Owner can hand-edit later.
2. **Channel allowlist seeding:** Ship with 8 channels seeded
   (4 educational + 4 content). Owner can prune from
   `data/feed-channels.json` later.
3. **Audio default:** Sound on by default, muted-fallback only where
   iOS Safari forces it. Full rule in **Audio behavior** below.
4. **Feed cap:** 50 entries. Daily cron (not weekly) so stale content
   cycles out in ~1 week.

## Seed channel allowlist

Mix of **educational** (slow, structured, learner-safe) and
**content** (native-pace entertainment) so the feed spans difficulty
levels:

| Channel | Handle | Why |
|---|---|---|
| YoYo Chinese | `@YoyoChinese` | HSK 1-3 structured lessons, slow + clear |
| Mandarin Click | `@MandarinClick` | HSK 1-2 learner stories, controlled speed |
| Da Da Mandarin Chinese | `@DadaMandarinChinese` | Slow comprehensible-input vlog |
| Jiayou Chinese | `@jiayouchinese2023` | HSK 1-level slow vlogs |
| Chinese Zero to Hero | `@ChineseZeroToHero` | Systematic HSK vocab + grammar |
| 小猪佩奇 中文官方 (Peppa Pig) | `@PeppaPigChineseOfficial` | Simple native dub, slow pace, kid-safe |
| DreamWorks Animation Taiwan | `@DWAtaiwan` | Kung Fu Panda / animations — high-energy dubbing |
| Amanda Tastes (曼食慢语) | `@AmandaTastes` | Native-speaker cooking vlog, calm pace |
| Tsai Aga (蔡阿嘎) | `@tsaiaga` | Taiwan's biggest YouTuber, vlog — higher difficulty |

**(9 channels total)** — "Lazy Chinese" wasn't found; replaced with
two slow-vlog channels (Da Da Mandarin, Jiayou Chinese) which both
hit the comprehensible-input slot. All 9 verified live via
`yt-dlp /@handle/videos`.

Owner can swap, prune, or add channels any time by editing
`data/feed-channels.json`.

## Audio behavior (addressing iOS Safari autoplay)

**Owner ask:** sound on by default, mute button available.
**Platform reality:** iPhone Safari blocks autoplay-with-sound
before any user interaction. There is no way around this.

**Ship these rules:**

- First video on page load: starts **muted** (iOS requirement).
- A one-time **"🔈 Tap to unmute"** overlay covers the player on
  first load. One tap enables sound for the entire session.
- After the first tap, all subsequent autoplaying videos in the
  session use sound by default.
- Session mute preference is stored in `sessionStorage` key
  `feed.muted` (resets on new tab).
- A small mute/unmute toggle is always visible in the corner.
- Once the owner has unmuted the first time on this device, future
  visits remember that in `localStorage` and show the "Tap to
  unmute" overlay only if they explicitly muted.

Net experience on iPhone Safari:

1. **First-ever visit:** one tap to unmute, feed scrolls with sound.
2. **Return visits:** sound is on automatically; one tap starts the
   first video with sound (iOS tap gesture requirement; same on
   TikTok web).

## Refresh cadence

- **Daily** cron: `0 8 * * *` UTC (02:00 CST).
- Per-channel max per run: **2 new videos**.
- Ceiling: 9 channels × 2 = 18 new/day. Realistic: 2–5/day (most
  channels don't post daily).
- Feed cap 50 → cycle time ~10 days.
- Monthly GH Actions usage estimate: ~300 min, well under free 2000.
