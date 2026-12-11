# stories

## ADDED Requirements

### Requirement: Stories gallery route
The system SHALL expose a `/stories` route listing imported stories
filterable by HSK level and section.

#### Scenario: Gallery loads
- **WHEN** the user navigates to `/stories`
- **THEN** `data/stories.index.json` SHALL be loaded
- **AND** every entry with `hsk_level` ≤ 3 SHALL render as a card
  grouped under its section heading, sorted ascending by
  `out_of_level_pct`

#### Scenario: HSK-level filter
- **WHEN** the user taps an HSK chip (1 / 2 / 3)
- **THEN** only stories with matching `hsk_level` SHALL remain visible
- **AND** tapping "All" SHALL restore every HSK level

#### Scenario: Section filter
- **WHEN** the user taps a section chip
- **THEN** only stories with matching `section` SHALL remain visible

#### Scenario: Card contents
- **GIVEN** a gallery card for a story
- **THEN** the card SHALL display: title_zh, title_en (if present),
  HSK badge, word_count, `out_of_level_pct` as a percentage

### Requirement: Story reader route
The system SHALL expose a `/stories/:id` route rendering one story.

#### Scenario: Story loads
- **WHEN** the user navigates to `/stories/<id>` with a valid id
- **THEN** `data/stories/<id>.json` SHALL be fetched dynamically
- **AND** paragraphs SHALL render in source order
- **AND** every `token` with a `text` SHALL render inline

#### Scenario: Invalid id
- **GIVEN** `/stories/:id` where id is not in
  `data/stories.index.json`
- **THEN** the route SHALL redirect to `/stories`

#### Scenario: Known-word dim
- **GIVEN** a token with `vocab_id` whose progress status is
  `"learned"`
- **THEN** that token SHALL render at `opacity: 0.4`

#### Scenario: Press-and-hold lookup
- **WHEN** the user presses and holds a vocab- or CEDICT-linked token
- **THEN** the same WordPopup used by `/video/:id` SHALL open
- **AND** release SHALL close the popup (no video rewind — nothing
  to seek in a static document)
- **AND** star / known toggles SHALL flow through the existing
  progress writer

#### Scenario: Reading complete marker
- **WHEN** the user opens `/stories/<id>` at least once
- **THEN** `stories.read.<id>` SHALL be set in `localStorage` to
  the timestamp of the first open
- **AND** the gallery card for that story SHALL render a "✓ read"
  badge

### Requirement: Story data shape
Each story's JSON file SHALL follow a fixed schema compatible with
the reader component.

#### Scenario: File shape
- **GIVEN** `data/stories/<id>.json`
- **THEN** the file SHALL deserialize to:
  ```
  {
    "id":            string,
    "title_zh":      string,
    "title_en":      string | null,
    "hsk_level":     1 | 2 | 3,
    "section":       string,
    "source":        "graded-readers",
    "source_ref":    string,
    "word_count":    number,
    "out_of_level_pct": number,
    "paragraphs": [
      {
        "tokens": [
          { "text": string, "vocab_id": string | null, "cedict": object | undefined }
        ]
      }
    ]
  }
  ```

#### Scenario: Index shape
- **GIVEN** `data/stories.index.json`
- **THEN** each entry SHALL mirror the story's metadata without
  `paragraphs` (keeps the gallery payload small)

### Requirement: Import pipeline
A local script SHALL convert source data into the committed JSON
files; it SHALL NOT run at request time.

#### Scenario: Script usage
- **GIVEN** `scripts/import-stories.mjs`
- **WHEN** the owner runs it
- **THEN** the script SHALL:
  1. Ensure `~/.cache/graded-readers/` contains a current clone
  2. For each chapter at HSK 1-3, tokenize with jieba, resolve against
     `data/vocab.json` and `data/cedict.json`
  3. Compute `out_of_level_pct` (tokens with HSK > story HSK level
     AND not in CEDICT ÷ total tokens)
  4. Infer `section` via substring match against `data/sections.json`
  5. Write `data/stories/<id>.json` and update index

#### Scenario: Owner can prune
- **GIVEN** the script accepts a `--only-hsk=1,2` flag
- **THEN** it SHALL import only those HSK levels
- **AND** stories outside the filter SHALL be removed from the
  committed set

### Requirement: Isolation from flashcards, video, feed
The stories capability SHALL NOT edit the internals of other modules.

#### Scenario: Shared components
- **GIVEN** the diff for this change
- **THEN** `WordPopup`, `CardActions`, `BreakdownPanel`,
  `ExamplePanel` SHALL be imported but not modified
- **AND** `src/review/*` SHALL have zero modifications
- **AND** `src/video/*` SHALL have zero modifications
- **AND** `src/feed/*` SHALL have zero modifications
