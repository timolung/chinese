# video-shorts

## ADDED Requirements

### Requirement: Video gallery route
The system SHALL expose a `/video` route that lists owner-curated
videos grouped by section.

#### Scenario: Gallery renders on first load
- **WHEN** the user navigates to `/video`
- **THEN** the page SHALL render each video in `data/videos.json`
  as a card showing: thumbnail (YouTube default), zh title, en
  title, section label, HSK-floor badge, and duration in `m:ss`
- **AND** cards SHALL be grouped under a heading per section,
  using the same section labels as `data/sections.json`

#### Scenario: Section filter
- **WHEN** the user taps a section chip above the gallery
- **THEN** only videos tagged with that section SHALL remain visible
- **AND** tapping "All" SHALL restore the full list

#### Scenario: Empty section elided
- **GIVEN** `data/videos.json` has no entries for a section
- **THEN** the section heading SHALL NOT render

#### Scenario: Chinese-only content policy
- **GIVEN** `data/videos.json`
- **THEN** every entry SHALL have `lang: "zh"` and audio SHALL be
  Chinese-language (not foreign-language with zh subs)
- **AND** the import script SHALL reject entries where the Whisper
  detected-language is not `zh` without a `--force-lang=zh` flag

### Requirement: Video player route
The system SHALL expose a `/video/:id` route rendering a YouTube
IFrame player above a single current-cue caption strip.

#### Scenario: Player loads with captions
- **WHEN** the user navigates to `/video/:id` with a valid id
- **THEN** a YouTube IFrame SHALL mount with the matching
  `youtube_id` with controls visible
- **AND** `data/captions/<id>.json` SHALL be fetched and parsed
- **AND** a caption strip SHALL render below the player showing
  only the **current** cue (not a scrolling list of cues)

#### Scenario: Invalid id
- **GIVEN** `/video/:id` where id does not exist in `data/videos.json`
- **THEN** the route SHALL redirect to `/video`

#### Scenario: No pinyin or English on the caption strip
- **GIVEN** the player is rendered in its default state
- **THEN** the caption strip SHALL display only zh characters
- **AND** no pinyin, English, or other annotation SHALL be visible
  anywhere on the strip
- **AND** there SHALL BE NO user-facing toggle to change this

#### Scenario: Current cue updates with playback
- **WHEN** the YouTube player's currentTime enters
  `[cue.t_start, cue.t_end)`
- **THEN** the caption strip SHALL replace its content with that
  cue's zh text
- **AND** when currentTime leaves the cue's range with no next cue
  starting within 300ms, the caption strip SHALL render empty
  (preserving layout height)

### Requirement: Karaoke-style character highlight
Within the current cue, each character SHALL visually emphasize as
it is being spoken, synchronized to playback.

#### Scenario: Character timing source
- **GIVEN** each character in `cues[].tokens[].chars`
- **THEN** each character SHALL have a `t_start` field measured in
  seconds from video start, derived at import time from Whisper
  word timestamps linearly interpolated across the characters of
  the word

#### Scenario: Highlighted character
- **WHEN** the player's currentTime enters
  `[char.t_start, next_char.t_start)` where `next_char` is the
  following character in the cue (or `cue.t_end` for the last)
- **THEN** that character SHALL render with the `.speaking` style
  (increased weight, accent color)
- **AND** all prior characters in the cue SHALL render with the
  `.spoken` style (slight dim)
- **AND** all later characters in the cue SHALL render with the
  default style

#### Scenario: Highlight pauses when video pauses
- **WHEN** the video is paused (for any reason, including
  press-and-hold popup)
- **THEN** the current character highlight SHALL hold in place
- **AND** it SHALL resume advancement on player resume

### Requirement: Press-and-hold to look up
Pressing and holding a word on the caption strip SHALL pause the
video and open a lookup popup; releasing SHALL close the popup and
resume playback.

#### Scenario: Press target granularity
- **GIVEN** the cue is tokenized into words via jieba at import time
- **THEN** each word SHALL be a single press target (one
  `<button>`-role element per word, not per character)
- **AND** tap targets SHALL be at least 44pt tall per Apple HIG

#### Scenario: Press-down behavior
- **WHEN** the user begins pressing a word (pointerdown / touchstart)
- **THEN** the YouTube player SHALL pause within 100ms
- **AND** a popup SHALL open anchored near the pressed word
- **AND** the popup SHALL show: simplified, pinyin (with tone
  marks), English gloss, component breakdown (via
  `BreakdownPanel`), example sentence (via `ExamplePanel`), HSK
  level, and the `CardActions` star+known row

#### Scenario: Release behavior
- **WHEN** the user releases the press (pointerup / touchend / pointercancel)
- **THEN** the popup SHALL close
- **AND** the YouTube player SHALL resume playback from the
  paused timestamp
- **AND** if the user tapped Star or Known during the press, that
  change SHALL remain in effect (not reverted)

#### Scenario: Press on unknown token
- **GIVEN** a word with no matching `vocab_id` in `data/vocab.json`
  (proper noun, out-of-HSK, mis-tokenized)
- **THEN** pressing it SHALL still pause the video and open a
  popup showing only the raw simplified text and a "not in
  vocab" note
- **AND** release SHALL resume playback normally

#### Scenario: Press event cleanup on navigation
- **GIVEN** the user is press-holding when they navigate away
- **THEN** on route unmount, the player SHALL be destroyed and the
  pending popup state SHALL be discarded (no orphaned paused state)

### Requirement: Known-word dimming on caption strip
Characters belonging to words the owner has marked `known` SHALL
render at reduced opacity on the caption strip.

#### Scenario: Known dim
- **GIVEN** a word token whose `vocab_id` has `status === "known"`
  in the progress store
- **THEN** every character of that word SHALL render at
  `opacity: 0.4` when not currently in `.speaking` state
- **AND** `.speaking` style SHALL override the dim (full opacity +
  accent) so the current character remains readable

#### Scenario: Immediate reflection after marking known
- **GIVEN** the user marks a word Known inside the popup
- **AND** release has closed the popup
- **THEN** that word's characters on the caption strip SHALL
  update to the dimmed style without reload

### Requirement: Caption data format
Caption files SHALL be pre-tokenized and timestamp-resolved at
import time and committed as static JSON.

#### Scenario: Shape
- **GIVEN** `data/captions/<video_id>.json`
- **THEN** the file SHALL deserialize to:
  ```
  {
    "video_id": string,
    "source":   "whisper-large-v3" | "youtube-cc" | "manual",
    "cues": [
      {
        "t_start": number,
        "t_end":   number,
        "tokens": [
          {
            "text":     string,     // the word (1–4 chars typically)
            "vocab_id": string | null,
            "chars": [
              { "ch": string, "t_start": number }
            ]
          }
        ]
      }
    ]
  }
  ```

#### Scenario: Pinyin and English live in the vocab/enrichment stores
- **GIVEN** the above shape
- **THEN** caption files SHALL NOT contain pinyin or English for
  cues
- **AND** the player SHALL resolve pinyin/English on demand from
  `useVocab` and `useEnrichment` at popup-open time
- **AND** this applies even for unknown tokens (popup falls back
  to "not in vocab")

#### Scenario: Token and char resolution offline
- **GIVEN** the import script `scripts/import-video.mjs`
- **WHEN** a video is imported
- **THEN** audio SHALL be transcribed with Whisper large-v3
  (`word_timestamps=True`, `language=zh`)
- **AND** each word SHALL be tokenized with jieba on the Whisper
  text to merge Whisper's sub-word splits where needed
- **AND** each token SHALL be resolved against `data/vocab.json`
  by exact simplified match → `vocab_id` (null otherwise)
- **AND** each character's `t_start` SHALL be interpolated
  linearly across the Whisper word's `[start, end]` span

### Requirement: Isolation from existing modules
The video capability SHALL NOT modify the internals of flashcards,
library, vocab, or progress modules.

#### Scenario: No edits to review internals
- **GIVEN** the diff for this change
- **THEN** `src/review/sm2.ts`, `src/review/queries.ts`, and
  `src/review/session.ts` SHALL have zero modifications

#### Scenario: Progress writer reuse
- **GIVEN** the popup fires a Known or Star action
- **THEN** it SHALL call the exact same progress-write function as
  `src/ui/CardActions.tsx`, not a new copy
- **AND** writes SHALL follow the existing 1.5s debounce behavior

#### Scenario: Section definition reuse
- **GIVEN** the video gallery needs section labels
- **THEN** it SHALL import from `data/sections.json`, not define
  its own section strings
