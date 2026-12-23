# Architecture

High-level map of how this repo fits together. Not exhaustive — covers
the load-bearing pieces: data files, pipelines, frontend layout, and
the Google Sheets backend.

## Top-level data flow

```mermaid
flowchart LR
  subgraph External["External sources"]
    RSS[YouTube RSS]
    YT[YouTube watch page + timedtext]
    MDBG[mdbg.net CEDICT]
    HSK[krmanik/HSK-3.0 + no7z sentences]
    GR[graded-readers repo]
  end

  subgraph Pipelines["Local & CI scripts"]
    RF[refresh-feed.mjs<br/>daily GHA cron]
    IV[import-video.mjs<br/>manual local]
    IS[import-stories.mjs<br/>manual local]
    BC[build-cedict.mjs<br/>CI + local]
    ES[extract-seed.mjs<br/>import-sentences.mjs<br/>manual local]
  end

  subgraph Repo["Static data (committed)"]
    FEED[(feed.json<br/>+ captions/)]
    VIDS[(videos.json<br/>+ captions/)]
    STOR[(stories/*<br/>+ index)]
    VOC[(vocab.json<br/>sentences.json<br/>sections.json<br/>enrichment.json)]
    CED[(cedict.json<br/>gitignored)]
  end

  subgraph App["React app (GH Pages)"]
    UI[Routes: Home / Feed / Video /<br/>Review / Stories / WordList]
  end

  subgraph Sheets["Google Sheets + Apps Script"]
    GS[(progress sheet)]
    AS[Apps Script Web App<br/>Code.gs]
  end

  RSS --> RF
  YT --> RF
  YT --> IV
  MDBG --> BC
  HSK --> ES
  GR --> IS

  RF --> FEED
  IV --> VIDS
  IS --> STOR
  BC --> CED
  ES --> VOC

  FEED --> UI
  VIDS --> UI
  STOR --> UI
  VOC --> UI
  CED --> UI

  UI <-- password-gated --> AS
  AS <--> GS
```

Read this as: external sources feed scripts, scripts write static
JSON into `data/`, the React app reads those files + syncs
cross-device state through Apps Script to a Google Sheet.

## Static data files

| File | Produced by | Size / shape | Read by |
|---|---|---|---|
| `data/vocab.json` | `scripts/extract-seed.mjs`, `scripts/fix-vocab-english.mjs` (drops CEDICT "surname X" glosses) | ~2,200 HSK 1–3 entries | app (vocab lookup, review) |
| `data/sentences.json` | `scripts/import-sentences.mjs` | one example sentence per vocab | `WordDetail`, review |
| `data/enrichment.json` | `scripts/enrich-batch.mjs`, `scripts/import-makemeahanzi.mjs`, `scripts/regloss-enrichment.mjs` (repairs junk component glosses) | `{ [vocabId]: Breakdown }`, ~2.3 MB | `useEnrichment` (lazy fetch) |
| `data/sections.json` | hand-curated | theme tags (food, work, etc.) | feed section inference |
| `data/feed.json` | `scripts/refresh-feed.mjs` | rolling ~50 recent videos (sliding 14-day window overrides cap for young entries) | `/feed` |
| `data/feed-channels.json` | hand-curated | YouTube channel list + resolved channel_id | refresh-feed |
| `data/feed-blocklist.json` | `scripts/refresh-feed.mjs` | permafailed video IDs (3-attempt cap) | refresh-feed |
| `data/feed-provider-usage.json` | `scripts/refresh-feed.mjs` | monthly transcript-provider credit counters | refresh-feed |
| `data/videos.json` | `scripts/import-video.mjs` | curated/saved library | `/video`, `Library` |
| `data/captions/<id>.json` | refresh-feed + import-video | tokenized cues per video | `VideoPlayer` |
| `data/stories/*.json` | `scripts/import-stories.mjs` (HSK 1–6), `scripts/import-wikisource.mjs` (HSK 7+, Lu Xun) | story chapters | `/stories`, `StoryReader` |
| `data/stories.index.json` | import-stories | index of all stories | `/stories` list |
| `data/story-chars.json` | `scripts/rebuild-stories-index.mjs` | `{ [storyId]: "的12一5人" }` character counts, ~1.2 MB | `src/coverage` "% readable" (lazy fetch) |
| `data/sentence-literal.json` | `scripts/build-sentence-literal.mjs` (CEDICT + function-word table) | `{ [sentenceId]: gloss per tok }`, ~0.9 MB | Translate exercise (lazy fetch) |
| `data/char-gloss.json` | `scripts/build-char-gloss.mjs` (CEDICT) | `{ [char]: { pinyin, english[] } }` for chars that aren't standalone HSK words, ~130 KB | breakdown drill-down (lazy fetch) |
| `data/cedict.json` | `scripts/build-cedict.mjs` (via `scripts/lib/cedict.mjs`; skips surname-only / used-in entries) | ~11 MB dictionary, **gitignored**, built per-deploy | `StoryReader` (client-side word lookup) |

## Pipelines

### Feed refresh (automated, GHA cron — every 3 days)

```mermaid
sequenceDiagram
  autonumber
  participant Cron as GHA cron (02:00 CT, every 3d)
  participant Node as refresh-feed.mjs
  participant RSS as YouTube RSS
  participant Watch as youtube.com/watch
  participant Chain as transcript-providers/index.mjs
  participant YTAPI as youtube-transcript-api (py)
  participant SC as ScrapeCreators
  participant SD as Supadata
  participant SK as SocialKit
  participant Git as commit + push

  Cron->>Node: start
  Node->>RSS: fetch ~15 latest per channel
  Note over Node: shuffle within channel,<br/>round-robin across channels
  loop for each candidate (cap 15 imports / 100 attempts / 35 min)
    Node->>Watch: scrape ytInitialPlayerResponse
    Watch-->>Node: duration + title
    alt duration > 300s
      Node->>Node: skip + blocklist (too-long)
    else
      Node->>Chain: fetchTranscript(id)
      Chain->>YTAPI: try free (python)
      alt hit
        YTAPI-->>Chain: cues (0 credits)
      else miss / ip-blocked
        Chain->>SC: original_audio=true, cache=7d
        alt hit
          SC-->>Chain: cues (1 credit, or 0 if cached/miss)
        else miss / quota
          Chain->>SD: lang=zh-Hans
          alt hit
            SD-->>Chain: cues (1 credit)
          else miss / quota
            Chain->>SK: url param
            SK-->>Chain: cues (1 credit) or miss
          end
        end
      end
      Chain-->>Node: {ok, cues, provider} or {run-exhausted}
      alt run-exhausted
        Node->>Node: abort run, keep quota for next tick
      else ok
        Node->>Node: jieba + OpenCC tw→cn + CEDICT lookup<br/>→ data/captions/<id>.json
      end
    end
  end
  Node->>Git: pull --rebase; commit; push (3x retry)
  Git->>Git: gh workflow run deploy.yml --ref main
```

Push etiquette: the step rebases onto any pushes that landed during the
run and retries the push a few times, so a race with a human push
doesn't drop ~15 captions' worth of imported work. Deploy is then
dispatched explicitly — the `GITHUB_TOKEN` push wouldn't otherwise
trigger it (GitHub blocks `GITHUB_TOKEN` events from starting other
workflows, excepting `workflow_dispatch` / `repository_dispatch`).

Credit ledger: each adapter reports `creditsUsed` on success, which the
orchestrator accumulates into `data/feed-provider-usage.json` keyed by
UTC month. On the first run of a new month the counters auto-reset.
Monthly caps are compile-time constants in `index.mjs` (ScrapeCreators
100, Supadata 100, SocialKit 20). Missing env var = silently skip that
provider; `quota-exhausted` or `bad-key` response = mark exhausted for
the rest of the month.

### Manual video import (owner, local Mac)

```mermaid
flowchart LR
  URL[YouTube URL] --> IV[import-video.mjs]
  IV --> YTD[yt-dlp]
  YTD -- audio --> W[whisper.cpp medium]
  W -- cues --> J[jieba + OpenCC]
  J -- tokens --> CE[CEDICT + vocab resolve]
  CE --> CAP[data/captions/<id>.json]
  IV --> V[data/videos.json append]
```

Uses the residential IP on the user's Mac, so yt-dlp and whisper
work where the GHA pipeline currently can't.

### Deploy (automated, GHA)

```mermaid
flowchart LR
  P[push to main] --> Chk[checkout]
  Chk --> Node[setup-node + npm ci]
  Node --> BC[build-cedict.mjs<br/>re-fetches from mdbg.net]
  BC --> V[vite build → dist/]
  V --> GH[GH Pages publish]
```

CEDICT is rebuilt fresh on every deploy because it's gitignored but
required by the stories reader's client-side word lookup.

## Frontend layout

```mermaid
flowchart TB
  M[main.tsx] --> A[App.tsx]
  A --> R{Router}
  R --> Home[Home]
  R --> Feed["/feed → Feed.tsx<br/>+ src/feed/FeedItem"]
  R --> Video["/video → Video.tsx<br/>+ src/video/VideoPlayer"]
  R --> Review["/review → ReviewSession.tsx<br/>+ src/review/sm2.ts"]
  R --> Stories["/stories → StoryReader.tsx<br/>+ src/stories/cedictStore"]
  R --> Word["/word/:id → WordDetail.tsx"]

  subgraph Shared["Shared data hooks (src/data/)"]
    UV[useVocab]
    UE[useEnrichment]
    UP[useProgress]
    US[useStarredVideos]
  end

  subgraph Sync["src/data/sync.ts"]
    SY[HTTP client for Apps Script]
  end

  Feed --> UV
  Video --> UV
  Video --> UE
  Review --> UV
  Review --> UP
  Review --> UE
  Stories --> UV
  Word --> UV
  Word --> UE
  Word --> UP

  UE --> VOC2[(data/enrichment.json)]
  UP --> SY
  SY -. GET/POST .-> AS[Apps Script Web App]
```

Rule from `CLAUDE.md`: feature folders (`src/feed/`, `src/video/`,
`src/stories/`, `src/review/`) must not cross-import; they share
only through `src/data/*` hooks and `src/ui/*` components.

## Google Sheets backend

The sync layer is a Google Sheet with a `progress` tab, fronted by an
Apps Script Web App (`scripts/apps-script/Code.gs`). It's the closest
thing to a backend this app has — no server, no database, just
`doGet`/`doPost` on a per-user sheet.

```mermaid
sequenceDiagram
  participant App as React app (device)
  participant AS as Apps Script Web App
  participant Sheet as Google Sheet

  Note over App,Sheet: Progress (SRS state) — offline-first
  App->>App: optimistic write to localStorage + IndexedDB
  Note over App: debounced flush, single-flight
  Note over App,AS: Login popup
  App->>AS: POST {action:"auth", password}
  AS-->>App: {ok:true} or {code:"unauthorized"}

  App->>AS: POST {action:"progress", password, data:[rows]}
  AS->>AS: hash+check password<br/>LockService for atomic append
  AS->>Sheet: upsert rows (newest-wins on updated_at)
  AS-->>App: {ok:true, written:N}

  Note over App,AS: Reconcile on mount / every ~60s
  App->>AS: GET ?action=progress
  AS-->>App: full snapshot
  App->>App: merge with pending writes by updated_at
```

Enrichment (word breakdowns: meaning/sound components, memory hooks)
is not in the sheet: it's static `data/enrichment.json`
(`{ [vocabId]: Breakdown }`), written by `scripts/enrich-batch.mjs` /
`scripts/import-makemeahanzi.mjs` via `scripts/lib/enrichment-file.mjs`
and fetched lazily by `useEnrichment`.

The sheet:

- **`progress`** — `id | starred | status | ease | interval_days | reps
  | due | last_reviewed | review_count | correct_count | updated_at`.
  SM-2 flashcard state per vocab card. Written often; read every
  ~60s to reconcile across devices.
  Non-vocab rows share the table by id prefix: `video:<id>` (saved
  videos), `story:<id>` (stories read), `day:YYYY-MM-DD` (daily
  activity: optional `cards_done` / `sentences_done` columns, blank on
  other rows). `src/data/activity.ts` records day rows from review,
  sentence practice and story mark-read; `src/data/streak.ts` turns
  them into current / longest streak.

Key client-side pieces (in `src/data/`):

- `auth.ts` — login state (`auth.v1`: profile, backend URL, password)
  in one localStorage key; logged in ⇔ URL + password.
- `sync.ts` — thin HTTP client over the logged-in URL; public GET
  reads, password-gated POST writes, `checkAuth` (POST `auth`) for
  login.
- `useEnrichment.ts` — lazy fetch of `data/enrichment.json` (`?url`
  asset), cached in module memory.
- `useProgress.ts` — offline-first: writes land in cache + pending
  queue immediately, flushed in debounced 200-row chunks. Unsent
  writes persist across tab close.
  A write rejected as unauthorized clears the password, which reopens
  the login popup; pending rows flush after re-login.

Profile (`src/profile/` + `routes/Profile.tsx`): streak and total
tiles, 30-day activity chart, the stories growth chart, a once-a-day
`StreakBanner` (mounted in `App.tsx`), and the header `ProfileAvatar`.

Login UI (`src/login/`): `LoginGate` (mounted in `App.tsx`) shows the
non-dismissible `LoginModal` until logged in. Named profiles → URLs
live in `src/login/profiles.ts`. `/profile` shows the active profile
and logs out (flush → reset progress cache → clear auth). Settings is
a popup (`src/settings/SettingsModal.tsx`), not a route, so opening it
never unmounts a session.

Setup for new devices: `scripts/apps-script/SETUP.md`.

## Deploy

- `.github/workflows/deploy.yml` — runs on every push to `main`,
  builds (`npm run build`) and publishes `dist/` to GitHub Pages.
- `.github/workflows/refresh-feed.yml` — runs every 3 days on cron,
  executes `refresh-feed.mjs`, commits `data/feed.json`
  + `data/captions/` + bookkeeping back to `main`, then explicitly
  dispatches `deploy.yml` via `gh workflow run` (the bot's
  `GITHUB_TOKEN` push wouldn't otherwise trigger it).
