# flashcards

## ADDED Requirements

### Requirement: Card format
The system SHALL display a flashcard with the following two sides:

- **Front:** simplified character or phrase, nothing else.
- **Back:** pinyin (with tone marks), English gloss(es), component
  breakdown, example sentence (zh + pinyin + en), and HSK level.

#### Scenario: Flipping a card
- **WHEN** a user taps/clicks or presses Space on a card front
- **THEN** the back face animates in and shows all five fields

#### Scenario: Breakdown section
- **GIVEN** a card for a meaning+sound compound character
- **THEN** the breakdown panel lists each component labeled either
  "meaning" (with its gloss, e.g., "扌 = hand") or "sound" (with
  pinyin and a match marker: exact / approximate / lost)
- **AND** shows a one-line memory hook tying them together

#### Scenario: Breakdown for non-compounds
- **GIVEN** a card for a pictograph or a two-meaning compound
  (e.g., 休 = person + tree)
- **THEN** the breakdown panel states the kind explicitly instead of
  inventing a sound component

#### Scenario: Uncertain breakdown
- **GIVEN** the breakdown is unknown or inferred poorly
- **THEN** the breakdown panel shows "uncertain" instead of a
  fabricated etymology

### Requirement: Review modes
The system SHALL provide the following review modes, selectable before
a session starts:

- `all` — every card in HSK 1–3
- `starred` — only cards the user has starred
- `unlearned` — only cards with status `new` or `learning`
- `by-section:<section>` — only cards whose `section` matches

#### Scenario: Starting a starred-only session
- **WHEN** the user picks "starred" mode and starts a session
- **THEN** only cards with `starred: true` enter the session queue
- **AND** the session ends when the queue is empty

### Requirement: SM-2 scheduling
The system SHALL schedule card reviews using the SM-2 algorithm:

- Each card has `ease` (default 2.5), `interval_days`, `reps`, and `due`.
- Ratings map: Again → reset reps, interval 1d, ease −0.20.
- Hard → ease −0.15, interval × 1.2.
- Good → ease unchanged, interval × ease.
- Easy → ease +0.15, interval × ease × 1.3.
- `due` is updated to `now + interval_days`.

#### Scenario: Due today vs scheduled later
- **GIVEN** a card with `due` ≤ today
- **WHEN** the user starts an `all` or `unlearned` session
- **THEN** the card is included in the session

- **GIVEN** a card with `due` > today
- **WHEN** the user starts an `all` or `unlearned` session
- **THEN** the card is excluded from the session

### Requirement: Session summary
The system SHALL show a summary at the end of every review session
with: cards reviewed, cards correct, and cards due tomorrow.

### Requirement: Fallback scheduler
If the SM-2 implementation is unstable, the system SHALL fall back to
a simple queue:

- Again → re-enqueue the card to the end of the current session.
- Good → mark `learning`, remove from session.
- Easy → mark `learned`, remove from session.

The fallback is toggled by a feature flag `review.algo` with values
`"sm2"` (default) or `"simple"`.
