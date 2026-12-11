# add-video-shorts

## Why

Owner wants to study Chinese from short-form video (YouTube Shorts, and
later TikTok-style verticals) on iPhone Safari with zh + pinyin + en
subtitles and tap-to-lookup that writes back to the same known/star
state the flashcard system already uses.

The browser-extension ecosystem (Language Reactor, Trancy, Zhongwen,
Yomitan, yt-mandarin-subs, Xiaopin, dual-sub-replay) solves this on
desktop Chrome but none of it runs on iPhone Safari. The iPhone App
Store has two credible plays today: **Linglass** (free, dual-sub
YouTube, tap-to-translate, built-in SRS) and **Dumpling Chinese**
($30 one-time, curated HSK YouTube shorts with synced pinyin + SRS).
Both are usable today, and the owner may want to keep using one as a
complement. Neither integrates with the owner's own vocab, known-word
list, or section progression — which is precisely this site's edge.

So the goal is not to re-build a dual-sub player from scratch but to
ship a minimally-featured in-site video surface whose differentiators
are (1) section-aligned curation, (2) tap-a-word reads/writes the
same Google Sheet backing flashcards, (3) "mark known" from a video
line updates the owner's library instantly.

## What changes

Introduces one new capability:

- **video-shorts** — a `/video` route with (a) a gallery of
  owner-curated YouTube videos tagged by section, and (b) a player
  that overlays synchronized zh + pinyin + en subtitles on a
  YouTube IFrame embed, with tap-a-word lookup that pulls from the
  existing enrichment/progress stores.

Data additions:

- `data/videos.json` — committed, static array of
  `{ id, youtube_id, title_zh, title_en, section, hsk_floor, duration_s }`
- `data/captions/<video_id>.json` — one file per video,
  shape `{ cues: [{ t_start, t_end, zh, tokens: [{ text, vocab_id }], pinyin, en }] }`
  (prebuilt with jieba at import time, tokens pre-linked to `vocab.json` by `id`).

No new backend tabs, no Apps Script schema change, no new credentials.
Reads use existing `useEnrichment` / `useProgress` / `useVocab` hooks.
Writes (mark-known, star) route through the existing
`CardActions.tsx` component and its debounced progress writer.

The site's existing routes are unchanged. `src/review/*` is unchanged.
`Library.tsx`, `Review.tsx`, `ReviewSession.tsx`, `WordDetail.tsx`,
`Home.tsx` get one net-new link each (Home dashboard card, Library
word-detail "find in videos" link); none of their internals change.

## Out of scope

- **TikTok / Douyin integration.** Hostile embed, no transcript API,
  mobile web fights custom overlays. Owner can use Lingopie DramaRizz
  or Linglass share-sheet if needed. Revisit as a separate change if
  demand remains.
- **Netflix / streaming service integration.** DRM blocks any in-browser
  overlay; this is why extensions exist on desktop. Use Jolii or
  Language Reactor Netflix web for Netflix, not us.
- **Owner-generated video upload / hosting.** No `<video>` tag path
  for self-hosted MP4s in this change. YouTube IFrame only.
- **Auto-transcription (ASR).** Captions are human-authored or pulled
  from YouTube CC at import time; no in-browser Whisper / cloud ASR.
- **Playback speed ramping, A/B loop, hide-caption training mode.**
  These are stretch (see `## Stretch goals`), not v1.
- **Progress tracking on videos** ("watched 5/10 shorts in the
  Transportation section"). Possible later; v1 ships read-only
  gallery + player.
- **Native iOS / Android app.** Mobile web (iPhone Safari) only.

## Features (v1 scope)

UX reference: **RealMersion-style**. Video on top, single caption
area below. Zh-only. No pinyin or English on screen by default.
Current character karaoke-highlights as it's spoken. Press-and-hold
a character → popup with meaning (pinyin + english + breakdown)
and the video pauses. Release → popup closes and video resumes.

1. `/video` gallery route grouped by section, with HSK-floor badge
   and thumbnail per video.
2. Section filter chips reusing the same section list as Library.
3. `/video/:id` player route: YouTube IFrame embed on top, a single
   caption strip below showing the current cue's **zh only**.
4. Within the current cue, characters karaoke-highlight in sync with
   playback (the character currently being spoken is visually
   emphasized; past characters in the cue dim slightly, future ones
   remain neutral).
5. No pinyin, no English visible on the caption strip at any time.
   No toggle. These appear only in the press-popup.
6. **Press-and-hold a character** (touchstart / pointerdown on
   mobile; mouse-down on desktop):
   - The video pauses immediately.
   - A popup opens anchored near the character, showing: simplified,
     pinyin, English, component breakdown, example sentence, HSK
     level, and the CardActions star+known row.
   - The popup stays open as long as the pointer is held.
7. **Release** (touchend / pointerup):
   - The popup closes.
   - The video resumes playback from where it paused.
8. Tapping the Known / Star toggle inside the popup fires the same
   writer as Library; closing/releasing does not dismiss unsaved
   state (writer debounces identically to Library).
9. "Known" characters render at reduced opacity on the caption
   strip so the owner can see at-a-glance what's new.
10. Mobile-first layout: works on iPhone Safari at 390×844. Press
    gesture handles iOS tap latency (uses pointer events, not
    `onClick`, to fire immediately).

## Stretch goals (not v1; propose separately if wanted)

- **A/B loop current cue** (double-tap the caption strip to loop
  the current cue N times).
- **Playback speed control** (0.75× / 1× / 1.25×).
- **Reveal-mode toggle** — one-tap (short press) on a character
  reveals its pinyin above the caption strip without pausing, for
  a few seconds. Distinct from the press-hold full popup.
- **Video watch-progress** stored in the `progress` tab as a new
  row-set (would require a schema addition — out of v1).
- **Owner-uploaded MP4** via a `<video>` tag path for content not on
  YouTube (TikTok rips, Douyin downloads). Separate change.
- **Previous/next cue swipe** on the caption strip for quick
  navigation without using the YouTube controls.
- **Pinyin reveal for the whole cue** on a long-press of a neutral
  area (not a character) — useful for tone-pattern review.
- **Share-to-site from iOS** (would need PWA + Share Sheet; corporate
  iPhone constraint blocks this today).

**Explicitly dropped** (previously stretch, now removed on owner
clarification): persistent pinyin toggle, persistent English toggle,
hide-subtitle training mode, cue-list view (replaced by single
current-cue strip).

## Modularity constraints (hard requirements)

- New files only; no edits to `src/review/*`, `src/data/useVocab.ts`,
  `src/data/useProgress.ts` beyond additive helpers.
- Reuse `src/ui/CardActions.tsx` for star/known toggles; do not
  duplicate.
- Reuse `src/ui/BreakdownPanel.tsx` and `src/ui/ExamplePanel.tsx`
  inside the tap-word popup; do not re-render enrichment from scratch.
- Reuse `data/sections.json` for section-filter chips; do not
  redefine section labels in the video module.
- Captions tokenization happens at **import time** in a script
  (`scripts/import-video.mjs`), not in the browser. Browser receives
  pre-tokenized JSON with `vocab_id` already resolved.

## Third-party services

| Service              | Tier  | Role                                     | Cost |
| -------------------- | ----- | ---------------------------------------- | ---- |
| YouTube IFrame API   | Free  | Video playback + currentTime callbacks   | $0   |
| yt-dlp (local)       | Free  | Extract audio track from YouTube URL     | $0   |
| whisper.cpp (local)  | Free  | Transcribe Chinese audio + word timestamps | $0 (CPU time only) |
| nodejieba (local)    | Free  | Re-tokenize whisper output               | $0   |

**Zero API spend.** Pinyin and English come from the existing
`data/vocab.json` and enrichment sheet at popup-open time. No
per-cue translation or per-cue pinyin is generated or stored.

Out-of-vocab words (names, HSK 4+ terms Whisper picks up) render
as plain non-tappable tokens; pressing them opens a popup saying
"not in vocab". A CEDICT fallback is a stretch goal.

## Content scope

All videos are **Chinese-language audio content**. Target examples:

- Chinese dubs of popular shows / movies (e.g., Kung Fu Panda ZH,
  Peppa Pig ZH, animated films with native Chinese dub tracks).
- Native Chinese short-form content from YouTube Shorts (Chinese
  kids' channels, learner-safe entertainment, etc.).
- Chinese-language educational Shorts (cooking, travel, vlogs) that
  the owner already finds comprehensible-input-friendly.

Not in scope: English or other-language videos with Chinese
subtitles. The audio track IS the Chinese being learned; subtitles
are just a readable transcript of what's spoken.

Practical consequence: YouTube auto-generated CC on these videos is
often missing, poor, or in the wrong language. **Whisper-based ASR
at import time is the default caption source**, with YouTube CC used
only when present AND verified to match the audio.

## Decisions locked for v1

(Previously open; committing now to unblock scaffolding.)

1. **Curation workflow.** Script-only (`scripts/import-video.mjs
   <youtube_url>`). In-site import UI deferred to a future change
   proposal.
2. **Word-level timing source.** `whisper.cpp` run locally at import
   time. Zero API spend. The caller pays CPU time once per video.
   Cue-level linear-interpolation is the explicit fallback if a
   video's audio can't be transcribed. OpenAI Whisper API is
   **rejected** for v1 on cost-safety grounds.
3. **Tap granularity.** Word-level press target (jieba token),
   character-level karaoke highlight.
4. **Progress writes from popup.** Inherit Library's 1.5s debounced
   writer.

## Open questions still unresolved

- None blocking v1 implementation. Will surface new ones if they
  arise during Section 4 (player).
