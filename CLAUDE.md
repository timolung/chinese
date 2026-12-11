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
  new feature needs a new field on an existing data file, propose an
  OpenSpec change first; don't ad-hoc add fields.

If you catch yourself editing a file in another feature's folder to
make your feature work, stop and look for a hook or shared
component that can bridge instead.

## OpenSpec

- Non-trivial features start with an OpenSpec change under
  `openspec/changes/<name>/` with `proposal.md`, `tasks.md`, and
  `specs/<capability>/spec.md`. Smaller tweaks don't need one.
- Backlog features are proposals with a `**Status:** backlog`
  header at the top of `proposal.md`.

## Costs

- **Do not spend Claude API credits** unless the user has explicitly
  approved. All existing pipelines (whisper, jieba, CEDICT) are
  local and free; keep it that way. Script that would call Claude
  must be surfaced before running.
- **Do not add paid third-party APIs.** $60/mo total budget; prefer
  $0.

## Style

- No emoji in code or commits unless the user asks.
- Terse responses; no trailing summaries.
- Match the user's chosen UX idioms — press-and-hold ejected in
  favor of tap-to-toggle; subtitles ejected in favor of no caption
  karaoke. Don't quietly resurrect past approaches.
