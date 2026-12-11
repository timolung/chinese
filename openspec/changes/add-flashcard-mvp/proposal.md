# add-flashcard-mvp

## Why

Owner is studying HSK 3 and wants a flashcard experience tailored to
their current vocabulary (~700 known words), with stronger character
breakdowns than Anki provides out of the box, and progression that
respects what has already been learned.

## What changes

Introduces four new capabilities:

- **flashcards** — review session with SM-2 spaced repetition, multiple
  review modes (all / starred / unlearned / by section), and the
  five-field card format (simplified, pinyin, english, breakdown,
  example sentence) plus HSK level on the back.
- **vocab-content** — static vocab dataset of HSK 3.0 levels 1–3
  (~978 words) enriched with component breakdowns and example
  sentences, shipped as `data/vocab.json` in the repo.
- **progress-sync** — Cloudflare Worker + KV backend so starred and
  learned state syncs across devices without a database.
- **auth-gate** — cosmetic password gate using a committed SHA-256
  hash; blocks the public URL from casual visitors.

Each capability has its own spec file under `specs/`.

## Out of scope

- Multi-user support (one user forever).
- Real authentication (acknowledged cosmetic gate).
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
