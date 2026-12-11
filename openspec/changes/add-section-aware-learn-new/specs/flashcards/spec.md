# flashcards

## MODIFIED Requirements

### Requirement: Review modes — section-aware `new`
The `new` mode SHALL build a thematically-coherent queue instead
of picking the first N unlearned words in file order.

#### Scenario: Normal anchor
- **GIVEN** the owner has unlearned words in multiple sections
- **WHEN** `buildQueue(vocab, progress, { kind: "new", limit: 10 })`
  runs
- **THEN** the first id returned SHALL be the earliest-HSK-level
  unlearned word in file order (the "anchor")
- **AND** the remaining ids SHALL be the next 9 unlearned words
  whose `section` matches the anchor's section
- **AND** within the matching-section pool, same-HSK-level words
  SHALL come before higher-HSK-level words

#### Scenario: Thin anchor section
- **GIVEN** the anchor's section has fewer than 10 unlearned words
  across all HSK levels combined
- **THEN** the queue SHALL contain all available unlearned words from
  that section (in HSK order)
- **AND** the remaining slots SHALL be filled by the next unlearned
  words in file order (any section)

#### Scenario: All unlearned exhausted in section
- **GIVEN** the owner has fully learned every word of their anchor
  section's eligible HSK level
- **AND** the section still has unlearned words at higher HSK levels
- **THEN** those higher-HSK unlearned words SHALL be included
  in session order

#### Scenario: Limit respected
- **GIVEN** any state
- **WHEN** `buildQueue` is called with `{ kind: "new", limit: N }`
- **THEN** the returned array length SHALL be at most N

### Requirement: Session preview
The home dashboard SHALL display the predicted anchor section for
the next new-learning session.

#### Scenario: Button copy
- **WHEN** Home renders the "Learn 10 new" primary button
- **THEN** the button subtitle SHALL include the anchor section
  label (e.g. "Learn 10 new · food")
- **AND** if no unlearned words remain, the button SHALL render
  disabled with "Nothing new — all learned"
