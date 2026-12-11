# video-feed

## ADDED Requirements

### Requirement: Feed route
The system SHALL expose a `/feed` route that renders a vertical
snap-scroll list of auto-imported feed entries, newest first.

#### Scenario: Feed loads
- **WHEN** the user navigates to `/feed`
- **THEN** `data/feed.json` SHALL be loaded (statically imported)
- **AND** each entry SHALL render in its own full-viewport section
  with CSS `scroll-snap-align: start`
- **AND** the first entry SHALL be positioned at viewport top

#### Scenario: Scroll to next
- **WHEN** the user scrolls vertically past the current entry
- **THEN** the next entry SHALL snap into the viewport
- **AND** its YouTube player SHALL load (if not already loaded)
- **AND** the previously-current player SHALL pause

### Requirement: Audio behavior
The feed SHALL respect the owner's "sound on by default" preference
within the limits of iOS Safari's autoplay policy.

#### Scenario: First visit
- **GIVEN** no `feed.mutedPref` entry in `localStorage`
- **WHEN** the user opens `/feed`
- **THEN** the first video SHALL start muted (iOS autoplay rule)
- **AND** a full-coverage "🔈 Tap to unmute" overlay SHALL appear
- **AND** on tap, every player in the session SHALL unmute
- **AND** `feed.mutedPref: "off"` SHALL be stored in `localStorage`

#### Scenario: Subsequent autoplays within a session
- **GIVEN** the user has already tapped to unmute during this
  session
- **WHEN** a new feed entry scrolls into view and autoplays
- **THEN** it SHALL play with sound on (no additional tap needed)

#### Scenario: Toggle control always visible
- **GIVEN** the feed is rendered
- **THEN** a small 🔊 / 🔇 toggle SHALL be visible fixed to the
  bottom-right corner
- **AND** tapping it SHALL mute or unmute all players in the feed
- **AND** `feed.mutedPref` in `localStorage` SHALL be updated to
  reflect the new preference

#### Scenario: Return visit, unmute was preferred
- **GIVEN** `feed.mutedPref: "off"` in `localStorage`
- **WHEN** the user opens `/feed` fresh
- **THEN** the overlay SHALL still appear (iOS autoplay-with-sound
  rule requires a tap on fresh page loads)
- **AND** the overlay SHALL briefly state "Tap to continue with
  sound"

#### Scenario: Empty feed
- **GIVEN** `data/feed.json` is `[]` or missing
- **THEN** the route SHALL render a placeholder saying
  "No feed items yet. Refresh runs weekly" with a link to the
  `refresh-feed` workflow in GitHub Actions

### Requirement: Shared player + caption behavior
The feed SHALL use the same player, caption strip, and word popup
components as the library route.

#### Scenario: Tap behavior
- **GIVEN** the current feed entry is playing
- **WHEN** the user taps a vocab-linked word in the caption strip
- **THEN** the video SHALL pause
- **AND** the WordPopup SHALL open with the same contents as in
  `/video/:id`
- **AND** tapping the same word again (or tapping the backdrop)
  SHALL close the popup, rewind the player, and resume

#### Scenario: Known-word dim
- **GIVEN** a word's `vocab_id` has `status === "learned"`
- **THEN** that word SHALL render at `opacity: 0.4` on the feed
  caption strip, identical to the library behavior

### Requirement: Star to promote to library
Each feed entry SHALL have a star control that adds the entry to
`data/videos.json` when tapped.

#### Scenario: Star empty
- **GIVEN** a feed entry whose `youtube_id` is not present in
  `data/videos.json`
- **WHEN** the user taps the star
- **THEN** an entry SHALL be appended to `data/videos.json`
  with: id, youtube_id, title_zh, title_en (inferred from zh title
  if not provided), section (derived from title or default "feed"),
  hsk_floor 1, duration_s
- **AND** the entry SHALL appear in `/video` on next load

#### Scenario: Star already-starred
- **GIVEN** the entry is already in `data/videos.json`
- **WHEN** the user taps the star
- **THEN** the entry SHALL be removed from `data/videos.json`
- **AND** the star SHALL toggle to empty

#### Scenario: Promotion does not touch captions
- **GIVEN** a feed entry is promoted to the library
- **THEN** `data/captions/<video_id>.json` SHALL remain unchanged
  and in-place; both `/feed` and `/video/:id` resolve to the same
  caption file

### Requirement: Channel allowlist
The system SHALL expose a committed `data/feed-channels.json` file
listing YouTube channels eligible for autonomous feed refresh.

#### Scenario: Shape
- **GIVEN** `data/feed-channels.json`
- **THEN** the file SHALL deserialize to:
  ```
  [
    {
      "handle":           string,  // e.g. "@YoYoChinese"
      "name":             string,  // owner-visible label
      "max_per_refresh":  number,  // default 3
      "enabled":          boolean  // default true
    }
  ]
  ```

#### Scenario: Owner edits to add a channel
- **WHEN** a new entry is committed to `feed-channels.json`
- **THEN** the next `refresh-feed` workflow run SHALL include that
  channel's recent videos in the next feed refresh
- **AND** no site rebuild is required until the refresh writes
  `feed.json`

### Requirement: Feed refresh pipeline
A GitHub Actions workflow SHALL periodically run a script that
imports new videos from allowed channels and updates `feed.json`.

#### Scenario: Workflow runs
- **GIVEN** the `.github/workflows/refresh-feed.yml` workflow
- **WHEN** the schedule fires (daily 02:00 America/Chicago)
  OR a user triggers `workflow_dispatch`
- **THEN** the runner SHALL:
  1. Install yt-dlp, ffmpeg, whisper.cpp
  2. Restore the cached whisper medium model, or download it
  3. Run `scripts/refresh-feed.mjs`
  4. If any changes to `data/`, commit + push with message
     `feed: refresh (<N> new)`

#### Scenario: Script finds new videos
- **GIVEN** a channel in `feed-channels.json` with
  `max_per_refresh: 3`
- **WHEN** `refresh-feed.mjs` lists the channel's `/shorts` AND
  `/videos` tabs with yt-dlp `--flat-playlist`
- **THEN** videos SHALL be filtered by:
  - `duration_s <= 300`
  - `youtube_id` not already in `feed.json` or `videos.json`
- **AND** the top `max_per_refresh` newest matching videos SHALL be
  imported using the shared transcribe-and-tokenize helper

#### Scenario: Feed pruning
- **GIVEN** `feed.json` has more than 50 entries after import
- **THEN** oldest entries SHALL be removed until the count is 50
- **AND** their `data/captions/<id>.json` files SHALL also be
  deleted to keep the repo clean
- **AND** if a pruned video is also in `videos.json` (owner
  promoted it), its captions SHALL be preserved

#### Scenario: Import failure is tolerated
- **GIVEN** a single video fails (copyright strike, region lock,
  whisper crash)
- **WHEN** the script encounters the error
- **THEN** the error SHALL be logged
- **AND** the script SHALL continue with the next video
- **AND** the workflow SHALL NOT fail if any videos succeeded

#### Scenario: No-op run
- **GIVEN** no new videos were imported
- **THEN** the script SHALL exit 0
- **AND** no commit SHALL be made

### Requirement: Section inference
When auto-importing a video, the pipeline SHALL attempt to assign a
section by scanning the title.

#### Scenario: Title contains a known section
- **GIVEN** a video with `title_zh` or `title_en` containing any
  section label from `data/sections.json` (case-insensitive,
  substring match)
- **THEN** the imported entry's `section` SHALL be that label
- **AND** if multiple match, the first-matching section in the
  sections.json order SHALL win

#### Scenario: No match
- **GIVEN** no section label is found in the title
- **THEN** the imported entry's `section` SHALL be `"feed"`
- **AND** the `/video` gallery SHALL render a `"feed"` section
  heading alongside existing sections when promoted entries exist

### Requirement: Isolation from library + review modules
The feed capability SHALL NOT modify library, review, or progress
module internals.

#### Scenario: No edits to library
- **GIVEN** the diff for this change
- **THEN** `src/routes/Video.tsx`, `src/routes/VideoPlayer.tsx`,
  `src/video/*` SHALL have at most additive edits (new exports,
  new components); existing component interfaces SHALL NOT change
  signature

#### Scenario: Shared caption schema
- **GIVEN** `data/captions/<id>.json` files
- **THEN** both feed-produced and library-produced files SHALL
  follow the identical schema (`data/captions.schema.json`)
- **AND** no `source: "feed"` marker is added — the `source` field
  stays `"whisper-local"`
