# auth-gate

## ADDED Requirements

### Requirement: Password hash committed to source
The system SHALL store the SHA-256 hash of the chosen password as a
constant in `src/config/password.ts`. The plaintext password SHALL
NOT be committed.

### Requirement: Login flow
The system SHALL present a `/login` route as the only publicly
reachable page. On submit, it SHALL hash the input with SHA-256 and
compare constant-time against the committed hash.

#### Scenario: Correct password
- **GIVEN** the user types the correct password
- **WHEN** they submit the form
- **THEN** the system sets a `sessionStorage` flag `authed=true` and
  redirects to `/home`

#### Scenario: Wrong password
- **GIVEN** the user types the wrong password
- **WHEN** they submit the form
- **THEN** the system shows an error and does not set the flag

### Requirement: Route guard
Every route other than `/login` SHALL redirect to `/login` if the
session flag is missing or invalid.

### Requirement: Cosmetic framing
The login page SHALL display a small disclaimer: "This page is not
secured; the password gate is cosmetic." so future-you is not
confused about the threat model.

### Requirement: Worker token separate from login
The Worker authorization token SHALL be stored in a build-time
environment variable (`VITE_WORKER_TOKEN`) and SHALL NOT be the same
as the user's login password. This keeps the public JS bundle from
leaking a password that might be reused elsewhere.
