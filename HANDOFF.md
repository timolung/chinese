# Handoff — Chinese learning site, next three scopes

You're picking up a project mid-stream. Read this top to bottom before
touching anything. The previous Claude instance ran out of context
window, not out of work.

## What this project is

Personal HSK-3-targeted Chinese learning site for one user (owner:
Timo Lung, github.com/timolung). Self-hosted on GitHub Pages at
**https://timolung.github.io/chinese/**. Repo at
**https://github.com/timolung/chinese**.

Owner knows ~700 Chinese words, is targeting HSK 3.0 (~2,245 cumulative
at L1–3). Intended usage is primarily on iPhone Safari (corporate
device — **cannot install anything outside the App Store, so no
sideloading, no PWA tricks that require installation beyond "Add to
Home Screen"**). Desktop is also used but mobile is the main surface.

## Current state

### Shipped and live

- **Flashcard MVP works end-to-end.** 2,227 HSK 1–3 words (from
  `krmanik/HSK-3.0`), 2,205 example sentences (from
  `no7z/hsk-sentences-audio`), section tags on all 2,227, SM-2
  spaced repetition, Library with combinable filters + pagination,
  mass "Known" toggle to import the owner's ~700 known words,
  dashboard on home.
- **Backend:** Google Apps Script bound to a Google Sheet. Two tabs:
  `enrichment` (component breakdowns) and `progress` (SRS state).
  Reads are public, writes require a password (SHA-256 hash stored
  server-side in Apps Script script properties, raw password sent in
  POST body over HTTPS). Rate limit: 5 failed writes → 15-min lockout.
- **Client caches** enrichment + progress in `localStorage`, reconciles
  on mount, and debounces writes 1.5s. `beforeunload` flush via
  `navigator.sendBeacon` as safety net.

### Running right now (do not kill)

A background node process is enriching the remaining ~2,077 breakdowns.
Started with:

```
SITE_WRITE_PASSWORD=... ANTHROPIC_API_KEY=... \
  node scripts/enrich-batch.mjs --size=2500 > /tmp/enrich-run.log 2>&1 &
```

PID when this was written: 33698 (verify with `ps aux | grep enrich`).
**Owner has asked for it to keep running.** Check progress with:

```bash
tail -5 /tmp/enrich-run.log
curl -sL "$(grep VITE_SHEETS_URL /Users/timo/Documents/chinese/.env | cut -d= -f2)?action=enrichment" \
  | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>console.log(Object.keys(JSON.parse(d).data).length))'
```

Expected completion at ~call 208. Script is resumable — if it dies,
re-running `node scripts/enrich-batch.mjs --size=2500` picks up from
where it stopped (skips `id`s already in the sheet).

If owner reports a bad breakdown, add `--force` to re-generate.

## What the owner wants next

Three scopes to explore, in no particular order. **All three are
still exploration — do not commit to implementation without checking
in.** Owner is OK with "use 3 separate tools" rather than building
one monolith.

### 1. Video / Shorts subtitle learning

Goal: watch YouTube/TikTok-style short-form Chinese video content
with zh + pinyin + en subtitles overlaid, on iPhone Safari.

The hard constraint is iPhone Safari with no extensions. The
earlier research surfaced these open-source options, **all of which
are Chrome extensions and therefore blocked on this device**:

- `pim97/Language-Reactor-alternative` (Xiaopin)
- `hoangkien1703/dual-sub-replay` (also has Android)
- `cmyui/yt-mandarin-subs`

So the realistic paths for iPhone are:

1. **In-site YouTube embed** — load a YouTube Shorts video in an
   `<iframe>` inside our own site, overlay our own subtitle track.
   YouTube's IFrame API gives timecodes we can use to sync. Transcript
   source would need to be pre-generated (youtube-transcript-api or
   similar) and pre-translated to zh+pinyin+en.
2. **TikTok** is harder — their embed is hostile, no transcript API,
   and their mobile web viewer actively fights custom overlays.
   Likely not feasible.
3. **Vendor + remix** approach — download a set of videos the owner
   wants to study, pre-caption them in a manual tool, serve both from
   our GitHub Pages site (or a CDN) inside an `<video>` tag with our
   own track.

**First deliverable owner asked for in this scope:** research + a
short design doc listing which of these (or alternatives) is
realistic on corporate iPhone Safari. Spawn an Explore / general-
purpose agent for discovery; do not start building until the owner
picks a direction.

### 2. Reading stories

Goal: a `/read` route on the site that lets the owner read graded
Chinese passages with tap-a-word to see pinyin + meaning, sharing
progress state with the flashcard system.

Best lead from the prior research: **`lbm364dl/graded-readers`** —
MIT-ish, 1.4M chars of HSK 1–6 graded content as JSON. Owner already
agreed to drop this in.

Plan outline (not yet started):

- Clone sibling repo at `/Users/timo/Documents/graded-readers/`.
- `scripts/import-readers.mjs` picks the HSK 1–3 subset, normalizes
  to `data/readers.json` committed in the repo.
- `src/routes/Read.tsx` lists readers, `src/routes/ReaderDetail.tsx`
  renders one with per-character tap handling.
- Tap a character/word → popup showing pinyin, meaning, and a
  `☐ Known` toggle (reuse `src/ui/CardActions.tsx`).
- No API needed — the source already ships English translations.

**Deliverable:** a working `/read` list → detail → tap-to-lookup
flow against committed HSK 1–3 reader data. Low risk, mostly data
plumbing + a Chinese text tokenizer in the browser.

Tokenization: either prebuild tokenized text at import time (using
jieba / tiny-segmenter), or fall back to per-character tap which is
simpler but less linguistically accurate. Prebuild is better.

### 3. Open-source apps evaluation

The owner wants to **actually use existing OSS tools in parallel with
our build**, not just mine them for data. Previous research found the
field thin for iPhone-Safari + OSS, but worth another look given a
year of OSS drift and the owner's "3 separate tools is fine" stance.

Earlier shortlist (re-verify currency before recommending):

- **Anki iOS** ($25 App Store, AGPL) + a community HSK 3.0 deck.
  Usable today. No section progression, no component breakdowns.
  Bridge tool while we build.
- **`s-mberli/hsknest`** — Next.js + Prisma + SQLite + FSRS. AGPL.
  Full HSK 3.0 web app. Self-hostable on Fly.io / Railway free tier.
  Mobile Safari works. **Lacks the component-breakdown feature the
  owner specifically wants.**
- No usable OSS tool exists for the video/shorts category on
  iPhone Safari.

**Deliverable for this scope:** run a fresh Explore / general-purpose
agent to re-survey the OSS Chinese-learning landscape with these
exact constraints, pick the 1–2 that are usable TODAY on the owner's
phone, and write setup instructions. Spawn the agent with a prompt
like the one in `scripts/agent-prompts/oss-evaluation.md` — no, that
file doesn't exist; write a tight brief yourself. Don't hand the
agent vague instructions.

## Hard constraints and preferences

- **iPhone Safari first.** Mobile-browser-friendly is non-negotiable.
  Chrome extensions, Android apps, macOS natives are out.
- **Budget:** $60/month total across all third-party services.
  Currently using ~$0 (Apps Script and GH Pages are free; Claude API
  spend is pay-per-call and sporadic). Prefer free tier.
- **No App Store sideloading.** Corporate device.
- **Writing (handwriting / stroke order) is NOT wanted.** Owner is
  learning to read and speak only. Any tool that forces writing goes
  to the bottom.
- **Progression matters** — owner wants to build up by section /
  theme, not shuffle random HSK 1–5 words. Section-based filtering
  is already in our site.
- **Tone / communication style:** owner wants terse, no emojis, no
  trailing summaries, one focused question at a time when clarifying.
  See `~/AGENTS.md` and `~/.claude/CLAUDE.md` for the full style
  guide — load those on first turn.

## Credentials and URLs

- **Repo:** https://github.com/timolung/chinese (public). `gh` is
  authenticated as `timolung` locally.
- **Live site:** https://timolung.github.io/chinese/
- **Apps Script deployment URL:** committed in `.env` at the repo
  root. Public (not a secret).
- **Write password:** owner's; `cbba57e9eec6985dc51c905efe17d9fa23266b227e7ea60a5c6ac2c28ffd9d02`
  is the committed SHA-256. The raw password is `timolearnschinese090926`.
  **This password was leaked in the prior transcript; owner was asked
  to rotate it, as of this handoff has not.** If the owner has
  rotated, ask for the new one before running scripts that write.
- **Anthropic API key:** owner pasted one earlier in the prior
  conversation; it may or may not have been rotated. Ask the owner
  for a current key before running Claude API scripts.

## Critical files and patterns

Use these; don't reinvent.

### Scripts

- `scripts/extract-seed.mjs` — reads sibling `../HSK-3.0` TSVs, emits
  `data/vocab.json`.
- `scripts/import-sentences.mjs` — reads sibling
  `../hsk-sentences-audio/dist/sentences.json`, emits
  `data/sentences.json`.
- `scripts/tag-sections.mjs` — one-shot Claude Haiku tagging; already
  done.
- `scripts/enrich-batch.mjs` — the breakdown batcher currently
  running. Supports `--size=N`, `--force`, `--dry-run`.
- `scripts/export-batch.mjs` — dump enrichment to markdown for human
  review (owner uses this to cross-check with work-Claude / Opus).
- `scripts/apps-script/Code.gs` — the backend. Apps Script editor
  for the bound sheet.
- `scripts/apps-script/SETUP.md` — one-time setup walkthrough.

### App code

- `src/data/useVocab.ts` — synchronous read of committed vocab.
- `src/data/useEnrichment.ts` — reconciles with Apps Script, caches
  in `localStorage`.
- `src/data/useProgress.ts` — same pattern for progress; writes are
  debounced and password-gated.
- `src/data/passwordPrompter.ts` + `src/data/WriteProvider.tsx` —
  the bridge that lets non-React code trigger the password modal.
- `src/review/sm2.ts` — SM-2 scheduler, also exports
  `markLearned` / `resetToNew` / `toggleStarred`.
- `src/review/queries.ts` — `buildQueue` and `countSection` /
  `countAllSections`.
- `src/review/session.ts` — Zustand store for an active review
  session.
- `src/ui/CardActions.tsx` — the star + known toggle pair. **Reuse
  this in /read when wiring tap-to-lookup.**
- `src/ui/BreakdownPanel.tsx` + `src/ui/ExamplePanel.tsx` — the
  back-of-card renderers. Both handle "pending" state.

### Data

- `data/vocab.json` — 2,227 entries, committed.
- `data/sentences.json` — per-vocab-id sentence lookup.
- `data/sections.json` — fixed theme vocabulary (38 themes).
- Enrichment + progress are NOT in the repo — they live in the
  Google Sheet.

### OpenSpec

- `openspec/changes/add-flashcard-mvp/` — the active change
  proposal. Spec updates welcome.
- `openspec/config.yaml` — project context block; update when the
  model changes.

## Immediate action items for the new instance

In priority order:

1. **Verify the enrichment process is still alive.** `ps aux | grep
   enrich` + `tail /tmp/enrich-run.log`. If it died, restart with
   the command at the top of this doc; it's resumable.

2. **Reload this handoff in memory and pick a scope.** The three
   scopes above are parallel. Pick based on which one the owner
   indicates. If no indication, default to **scope 3 (OSS
   evaluation)** because it's the lightest-touch and might eliminate
   one of the other scopes.

3. **Do not assume prior-conversation context.** This doc is the
   source of truth; the earlier chat is lost on fresh spin-up.

4. **First real response to the owner should be <5 lines**: a status
   confirmation + one focused question about which scope to tackle
   first.

## Things to avoid (hard-earned lessons from the prior session)

- **Don't put secrets in chat.** Owner has leaked the write password
  and an Anthropic API key already. If a new secret is needed,
  suggest they run the command themselves with `!<command>` in the
  prompt, or walk them through rotating + storing in a password
  manager.
- **Don't commit `.env.local`.** It's git-ignored intentionally.
  `.env` IS committed and contains only the Apps Script URL.
- **Don't trust the task notification system for backgrounded
  processes started with `&`.** The shell returns immediately and
  Claude's notification fires, but the real work keeps running.
  Check `ps` and the log file manually.
- **Don't invent character etymologies when generating breakdowns.**
  The strict-prompt rules in `scripts/enrich-batch.mjs` matter.
  If you tighten the prompt, re-run a small sample with `--force`
  and spot-check before touching the full batch.
- **Don't expand the vocab source.** Owner explicitly chose
  `krmanik/HSK-3.0` and the minimal field set. If you need more
  fields, ask first.
- **Component breakdowns are human-reviewable in the sheet.** Owner
  edits a row → the app shows the edit on next load. Keep that
  loop intact.
