# progress-sync

## ADDED Requirements

### Requirement: Google Apps Script backend
The system SHALL back its mutable data (progress + enrichment edits)
with a Google Apps Script web app bound to a single Google Sheets
spreadsheet. The spreadsheet SHALL contain two sheets:

- `enrichment` — columns: `id`, `breakdown_json`, `example_zh`,
  `example_pinyin`, `example_en`, `updated_at`.
- `progress` — columns: `id`, `starred`, `status`, `ease`,
  `interval_days`, `reps`, `due`, `last_reviewed`, `review_count`,
  `correct_count`.

The Apps Script SHALL expose GET and POST handlers routed by an
`action` query parameter.

#### Scenario: Reading enrichment
- **WHEN** client calls `GET ?action=enrichment` with a valid token
- **THEN** the script returns all enrichment rows as a JSON object
  keyed by `id`

#### Scenario: Writing progress for one card
- **WHEN** client calls `POST ?action=progress&id=<id>` with a valid
  token and a JSON body shaped like a single row minus `id`
- **THEN** the script upserts the row in the `progress` sheet and
  returns `204`

### Requirement: Shared-secret auth
Every request SHALL require a header `X-Site-Token` matching a value
stored in the Apps Script's script properties. The value is NOT the
user's login password.

#### Scenario: Missing or wrong token
- **WHEN** a request omits or mismatches the token
- **THEN** the script returns `401 Unauthorized`

### Requirement: Offline-first local cache
The client SHALL cache the latest enrichment and progress snapshots
in IndexedDB and read from them synchronously on render.

#### Scenario: App load
- **WHEN** the app starts
- **THEN** it reads cached snapshots immediately
- **AND** fires background `GET ?action=enrichment` and
  `GET ?action=progress`
- **AND** on reconcile, remote rows with a newer `updated_at` /
  `last_reviewed` overwrite local rows

#### Scenario: Debounced writes
- **WHEN** the user makes a progress change (rate card, star, etc.)
- **THEN** the client writes to IndexedDB synchronously
- **AND** schedules a debounced (2-second) POST per changed row

### Requirement: Quota awareness
Apps Script has daily quotas (6 min/execution; ~20k URL fetches/day
for consumer accounts). The system SHALL batch concurrent writes
into ≤10 requests/minute and surface errors to the user when quota
is exceeded, rather than silently dropping data.

### Requirement: No service account, no OAuth
The Apps Script runs under the owner's Google account. Clients
authenticate only via the shared token. The client SHALL NOT
implement OAuth, service-account JWTs, or any other Google auth
mechanism.
