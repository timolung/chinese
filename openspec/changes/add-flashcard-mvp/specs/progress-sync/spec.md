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
- **WHEN** client calls `GET ?action=enrichment` (no auth required)
- **THEN** the script returns all enrichment rows as a JSON object
  keyed by `id`

#### Scenario: Writing progress for one card
- **WHEN** client calls `POST ?action=progress&id=<id>` with a valid
  write password and a JSON body shaped like a single row minus `id`
- **THEN** the script upserts the row in the `progress` sheet and
  returns `204`

### Requirement: Public reads, password-gated writes
Reads (`GET`) SHALL be unauthenticated — anyone with the URL can
fetch enrichment and progress. Writes (`POST`) SHALL require a
password supplied in an `X-Write-Password` header.

#### Scenario: GET without password
- **WHEN** a GET request arrives with no `X-Write-Password`
- **THEN** the script serves the requested read normally

#### Scenario: POST with no or wrong password
- **WHEN** a POST request omits the header or sends a password
  whose SHA-256 does not match the stored hash
- **THEN** the script returns `401 Unauthorized`
- **AND** increments a failed-attempt counter for the current IP
  prefix in script properties

### Requirement: Hash lives server-side only
The script SHALL store the SHA-256 hash of the chosen write password
in its script properties. The hash SHALL NOT be committed to the
public repo, SHALL NOT be shipped in the JS bundle, and SHALL NOT
appear in any response body.

#### Scenario: Attacker reads the JS bundle
- **GIVEN** the repo is public and the SPA is served from GitHub Pages
- **WHEN** an attacker reads the bundle
- **THEN** no write password or write-password hash is discoverable

### Requirement: Write password stored on-device after first use
The client SHALL prompt for the write password only when the user
attempts a write and no password is in local storage. On a successful
write, the client SHALL persist the raw password to `localStorage`
under a stable key (e.g., `write_password_v1`) and reuse it on
subsequent writes without prompting.

#### Scenario: First write on a device
- **GIVEN** `localStorage.write_password_v1` is empty
- **WHEN** the user takes an action that needs a write
- **THEN** a modal prompts for the password
- **AND** on a 204 response, the password is persisted to
  `localStorage` and the action completes

#### Scenario: Password rotation
- **GIVEN** owner rotates the hash in script properties
- **WHEN** an existing device's cached password fails (401)
- **THEN** the client clears `localStorage.write_password_v1` and
  shows the modal again

### Requirement: Rate limiting on failed writes
The script SHALL rate-limit failed write attempts to slow brute-force
attacks. Default policy: after 5 consecutive 401s from the same IP
prefix within 15 minutes, further writes from that prefix return
`429 Too Many Requests` for 15 minutes.

Successful writes reset the counter.

#### Scenario: Attacker brute forces the endpoint
- **WHEN** an attacker sends 5 failed POSTs in under 15 minutes
- **THEN** the sixth POST from that IP prefix returns `429`
- **AND** the lockout persists for 15 minutes from the last 401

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
Apps Script has daily quotas (6-minute execution limit; ~20k URL
fetches/day for consumer accounts). The system SHALL batch concurrent
writes into ≤10 requests/minute and surface errors to the user when
quota is exceeded, rather than silently dropping data.
