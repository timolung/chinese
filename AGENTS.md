# Project rules for this repo

## Prime directive: modularity

**New features must not break existing code.** When adding any
feature, keep its code, files, and directories isolated so that:

- **New files first.** Prefer creating a new `src/<feature>/`
  directory and `src/routes/<Feature>.tsx` over editing existing
  modules.
- **Additive edits only** to shared code (`src/data/*`,
  `src/review/*`, `src/ui/CardActions.tsx`, `src/ui/BreakdownPanel.tsx`,
  `src/ui/ExamplePanel.tsx`, etc.). Export new helpers; never change
  existing signatures or rename existing exports.
- **No cross-feature imports** between sibling feature folders.
  `src/video/*` and `src/feed/*` may both import from `src/ui/*` and
  `src/data/*`, but they SHOULD NOT import each other.
- **Shared data goes through hooks**, not direct feature-to-feature
  file imports. Example: video uses `useVocab`, `useEnrichment`,
  `useProgress`. If a new feature needs vocab, it also uses
  `useVocab` — it does not reimplement loading.
- **Scripts share logic via `scripts/lib/`**, not by copy-paste.
  When two scripts need the same pipeline step, factor it into
  `scripts/lib/*.mjs`.
- **Static data files** (`data/vocab.json`, `data/sentences.json`,
  `data/sections.json`, `data/captions/*`, `data/feed.json`,
  `data/videos.json`, etc.) are read-mostly and schema-stable. If a
  new feature needs a new field on an existing data file, flag it
  before editing; don't ad-hoc add fields.

If you catch yourself editing a file in another feature's folder to
make your feature work, stop and look for a hook or shared
component that can bridge instead.

## KISS and orchestrator-file size

- **Keep it simple.** Prefer the dumbest working solution. No
  premature abstractions, no defensive layers for cases that can't
  happen, no reusable framework for a one-off need.
- **Single-use files are fine.** If a tiny hook or helper has one
  caller, it can still live in its own file to keep the orchestrator
  (route component, pipeline entrypoint) small.
- **Don't let orchestrator files balloon.** Routes under
  `src/routes/*.tsx` should delegate work to `src/<feature>/*`
  modules, not grow indefinitely. If a route file passes ~300 lines
  or starts juggling >3 concerns, extract instead of appending.
- **Consult before fragile changes.** If a feature's requirements
  push you toward changing shared signatures, mutating static data
  schemas, or threading new state through multiple feature folders,
  stop and flag the design before writing it. Easier to agree on
  architecture up front than to back out an awkward change.

## Branches

- **Build features on a branch, not on `main`.** Start from an up-to-date
  `main` and name it for the feature: `feature/<name>`, or `fix/<name>`.
- **One feature per branch.** Keep unrelated changes out of it.
- **Merge to `main` only when the user says so**, after the build and
  tests pass. Delete the branch once merged.
- Another session may share this checkout. Check `git status` before
  switching branches; use a `git worktree` if there is work in progress.

## Tests

- **Unit tests are the default.** Put rules, scoring, picking and data
  checks there, next to the code. A bug fix gets one that fails without
  the fix.
- **Feature tests (`e2e/`) are only for core flows:** log in, review,
  finish a lesson, practice, play a game, read a story, and never lose
  progress. A new feature doesn't get one by default. Extend an existing
  flow, or ask first.
- **Check the outcome, not the details:** progress was saved, the lesson
  finished. Don't check wording, colors, counts, layout or animation.
  Find things by button name or role.
- **If a design change breaks a feature test but the flow still works,
  the test was too detailed.** Loosen it or move the check to a unit
  test. Never loosen one to hide a real failure.
- **Check looks with temporary screenshots**, and don't commit them.

## Lessons

Before changing what a lesson teaches, asks or repeats, read
[docs/lessons](docs/lessons/README.md): word order, the parts and their
limits, sentence difficulty, and what happens after a miss. Update it in the
same commit.

## Costs

- **Do not spend LLM API credits** (Claude, OpenAI or any other)
  unless the user has explicitly approved. All existing pipelines
  (whisper, jieba, CEDICT) are local and free; keep it that way. A
  script that would call an LLM must be surfaced before running.
- **Do not add paid third-party APIs.** $60/mo total budget; prefer
  $0.

## Design

Mostly used on a phone, in short sessions many times a day.

- **Phone first.** Check at 320 and 393 px, in dark and light. Tap
  targets are at least 44 px; nothing depends on hover.
- **Taps feel instant.** Motion is short and never makes the user wait.
  The more often something is tapped, the less it does.
  - Yes: filters, tabs, tiles, buttons. New ones get it by themselves
    (`src/tap/`); tiles that open something add `data-tap="drop"`.
  - No: flashcard reviews, typing, scrolling, words in a text (a tint
    at most).
- **Colors:** black or white ground, sage and clay. Sage is right,
  learned and the main action; clay is still to learn, starred and
  earned. Take them from `src/theme/colors.css`, never write one into a
  component.

Use [design.md](design.md) to check a new screen or CSS change. The
implementation details are in `ARCHITECTURE.md`.

## Style

- No emoji in code or commits unless the user asks.
- Terse responses; no trailing summaries.
- Match the user's chosen UX idioms — press-and-hold ejected in
  favor of tap-to-toggle; subtitles ejected in favor of no caption
  karaoke. Don't quietly resurrect past approaches.
