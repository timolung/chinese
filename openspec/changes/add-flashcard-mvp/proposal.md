# add-flashcard-mvp

## Why

Owner is studying HSK 3 and wants a flashcard experience tailored to
their current vocabulary (~700 known words), with stronger character
breakdowns than Anki provides out of the box, and progression that
respects what has already been learned.

## What changes

Introduces three new capabilities:

- **flashcards** — review session with SM-2 spaced repetition, multiple
  review modes (all / starred / unlearned / by section), and the
  five-field card format (simplified, pinyin, english, breakdown,
  example sentence) plus HSK level on the back.
- **vocab-content** — static vocab dataset of HSK 3.0 levels 1–3
  (~978 words), split so base fields ship as `data/vocab.json` in the
  repo and enrichment (breakdowns + example sentences) is edited in
  a Google Sheet.
- **progress-sync** — Google Apps Script web app in front of a Google
  Sheet, holding both enrichment edits and SRS progress. Reads are
  public. Writes are gated by a password whose SHA-256 is stored only
  in Apps Script script properties and is prompted once per device
  (cached in `localStorage`). Rate-limited to deter brute force.

The site itself has no login gate; the URL is public. Protection is
focused on write access to the owner's Google Sheet.

Each capability has its own spec file under `specs/`.

## Out of scope

- Multi-user support (one user forever).
- Site-level login/auth. The URL is public.
- Mobile apps (responsive web only).
- Audio recording / pronunciation grading.
- Shorts feed and story generation (reach items, future changes).

## Third-party services

| Service              | Tier     | Role                               | Cost                    |
| -------------------- | -------- | ---------------------------------- | ----------------------- |
| GitHub Pages         | Free     | Static SPA hosting                 | $0                      |
| Cloudflare Workers   | Free     | Progress sync API                  | $0 (100k req/day)       |
| Cloudflare KV        | Free     | Progress storage                   | $0 (100k reads, 1k writes/day) |
| Claude API           | Pay-per  | One-time breakdown generation      | ~$3–8 one-time          |
