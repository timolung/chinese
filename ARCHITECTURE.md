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
    WS[Chinese Wikisource]
    MH[Make Me a Hanzi]
  end

  subgraph Pipelines["Local & CI scripts"]
    RF[refresh-feed.mjs<br/>GHA cron, every 5 days]
    IV[import-video.mjs<br/>manual local]
    IS[import-stories.mjs<br/>import-wikisource.mjs<br/>manual local]
    BC[build-cedict.mjs<br/>CI + local]
    ES[extract-seed.mjs<br/>import-sentence*.mjs<br/>manual local]
    BD[build-*.mjs, fix-vocab-*.mjs<br/>manual local]
  end

  subgraph Repo["Static data (committed)"]
    FEED[(feed.json<br/>+ captions/)]
    VIDS[(videos.json<br/>+ captions/)]
    STOR[(stories/*<br/>+ index)]
    VOC[(vocab.json<br/>sentences.json<br/>sections.json<br/>enrichment.json)]
    DER[(sentence-literal.json<br/>lookalikes.json<br/>similar-words.json<br/>grammar-notes.json<br/>char-*.json)]
    CED[(cedict.json<br/>gitignored)]
  end

  subgraph App["React app (GH Pages)"]
    UI[Lessons / Games / Stories /<br/>Reels / Profile]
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
  WS --> IS
  MH --> BD
  MDBG --> BD

  RF --> FEED
  IV --> VIDS
  IS --> STOR
  BC --> CED
  ES --> VOC
  VOC --> BD
  BD --> VOC
  BD --> DER

  FEED --> UI
  VIDS --> UI
  STOR --> UI
  VOC --> UI
  DER --> UI
  CED --> UI

  UI <-- password-gated --> AS
  AS <--> GS
```

Read this as: external sources feed scripts, scripts write static
JSON into `data/`, the React app reads those files + syncs
cross-device state through Apps Script to a Google Sheet.

## Static data files

The word list, the story index and React are files of their own (`manualChunks` in `vite.config.ts`), so an
update that leaves them alone downloads only the app's code. Until the app is there, after 0.8 s, `index.html`
shows a loading screen, with its own copies of `--bg`, `--text-muted` and the panda of `src/panda`.

Shipped to the browser. "Lazy" = fetched the first time it's needed.

| File | Produced by | Size / shape | Read by |
|---|---|---|---|
| `data/vocab.json` | `extract-seed.mjs`, then `enrich-vocab.mjs`, `spoken-frequency.mjs` (`freq_rank`, from film subtitles), `tag-sections.mjs` and the `fix-vocab-*.mjs` scripts | ~11,000 HSK entries (7–9 stored as level 7), 2.5 MB | `useVocab`: everything |
| `data/sections.json` | hand-curated | theme tags (food, work, etc.) | filters, feed section inference |
| `data/first-lessons.json` | hand-written | the first 30 lessons: a name and five HSK 1 words each | `src/data/firstLessons.ts`: order and names of lessons |
| `data/enrichment.json` | `enrich-batch.mjs`, `import-makemeahanzi.mjs`, `import-char-hooks.mjs`, `import-word-hooks.mjs`, `regloss-enrichment.mjs` (repairs junk component glosses) | `{ [vocabId]: Breakdown }`, 2.6 MB | `useEnrichment` (lazy) |
| `data/char-breakdowns.json` | `import-char-hooks.mjs` | `{ [char]: Breakdown }` for characters that aren't HSK words on their own, 330 KB | character popup (lazy) |
| `data/char-gloss.json` | `build-char-gloss.mjs` | `{ [char]: { pinyin, english[] } }` for characters that aren't HSK words on their own | character popup (lazy) |
| `data/char-readings.json` | `build-char-readings.mjs` | `{ [char]: Reading[] }` for characters read more than one way | character popup (lazy) |
| `data/word-readings.json` | hand-written | `{ [word]: { pinyin, english[] }[] }`: the other readings of 188 words that have more than one (地 dì, also de); the usual one is in `vocab.json` | `src/word-card` under the meanings, dictionary search (lazy) |
| `data/word-meanings.json`, `data/word-labels.json` | `import-word-meanings.mjs` | `{ [word]: { en[], hsk, s[] }[] }`: the meanings of a word apart from each other, the main one first, with the level that teaches each and sentences that use it; and its label, `english[0]` in `vocab.json`. HSK 1 to 6 so far. `word-pos.json` (part of speech) and `word-meaning-examples.json` (sentences) are its hand-written corrections. Checked by `src/word-card/wordMeanings.test.ts` | `src/word-card` (lazy), `build-sentence-literal.mjs` |
| `data/sentences.json` | `import-sentences.mjs` | one example sentence per word, 3.2 MB | `ExamplePanel` (lazy, fetched ahead after the corpus by `src/ui/exampleSentences.ts`) |
| `data/sentence-corpus.json` | `import-sentence-corpus.mjs` | 9,931 tokenized sentences, 2.8 MB | `src/sentences`, sentence practice, lessons |
| `data/sentences-tatoeba.json` | `import-tatoeba.mjs` | 9,216 more in the same form, for HSK 3–9 words that had too few; no recordings, no grammar tags, 2.1 MB | loaded with the corpus by `src/sentences/corpusStore.ts` |
| `data/sentences-wiktionary.json` | `import-wiktionary.mjs` | 412 more, for HSK 5–9 words still short; no recordings | as above |
| `data/sentences-adapted.json` | `import-adapted-sentences.mjs` | 2,429 more, a second sentence for HSK 5–9 words that had one, written around a real use of the word (`for`); no recordings, 600 KB | as above |
| `data/sentences-first.json` | `import-first-sentences.mjs` | 480 easy ones for the first lessons, made only of their words; no recordings, 80 KB | as above |
| `data/sentences-more.json` | `import-more-sentences.mjs`, from `data/more-sentences.txt` (hand-written) | 406 more, for words that had none or, up to HSK 6, only one; no recordings | as above |
| `data/replies.json` | written by hand from story dialogue (`from`) | 40 questions with a reply, and the words that don't belong in it | `src/replies` |
| `data/reply-questions.json` | `import-reply-questions.mjs`, from lines written by hand | a question for one of the app's sentences (`for`), so it can be built as a reply, and the words that don't belong in it | lessons (`src/routes/lessonReply.ts`), `src/replies` |
| `data/grammar-points.json` | `import-sentence-corpus.mjs` | 70 grammar points for HSK 1–2 with sentence counts | grammar browser |
| `data/grammar-basics.json` | hand-written | the notes of those 70, and for any point the words it is about where its name doesn't say | as below |
| `data/grammar-notes.json` | `import-grammar-notes.mjs` | 421 grammar points for HSK 3–9, each with a note and the ids of up to 40 sentences, 170 KB | grammar browser, grammar line, word cards (`src/sentences/GrammarOfWord.tsx`) (lazy) |
| `data/sentence-literal.json` | `build-sentence-literal.mjs` | `{ [sentenceId]: gloss per tok }`, 1.6 MB | sentence practice, lessons (lazy) |
| `data/lookalikes.json` | `build-lookalikes.mjs` | groups of easily confused characters | look-alikes game, lessons |
| `data/rare-readings.json` | `build-rare-readings.mjs` | `{ [word]: pinyin[] }`, real readings the app doesn't teach, so Select all never calls one wrong | `src/select-all` (lazy) |
| `data/similar-words.json` | `import-similar-words.mjs` | 518 sets of easily mixed-up words, each word with when to use it and a real sentence, 380 KB | `src/similar-words`, `src/select-all` (lazy) |
| `data/stories/*.json` | `import-stories.mjs` (HSK 4–5; it skips HSK 1–3 and 6, which were corrected by hand, and the HSK 4–5 books in its `RESTORED` list), `import-wikisource.mjs` (HSK 7+, Lu Xun); HSK 1–3, 6 and `source: "original"` ones are written by hand, so `import-stories.mjs --clean` loses them | ~1,100 story chapters | `StoryReader` |
| `data/story-english/<id>.json` | `story-english.mjs` | `{ [paragraph]: English }`, for some stories so far; written with Claude | `src/story-english` (lazy) |
| `data/stories.index.json` | `rebuild-stories-index.mjs` | index of all stories | story list, lessons |
| `data/story-chars.json` | `rebuild-stories-index.mjs` | `{ [storyId]: "的12一5人" }` character counts, 1.2 MB | `src/coverage` "% readable" (lazy) |
| `data/story-quiz/<id>.json` | written with Claude | three questions about a story with their English and two choices each, the first right; `quote` is the text that proves the answer. Only facts the story states, checked by a second reader who didn't know the answers (not those of 你好，好好). Without `qEn` it is asked in English, for the first four lessons | `src/story-quiz` (lazy) |
| `data/story-words.json` | `rebuild-stories-index.mjs` | words in each story, 3.3 MB | picks a lesson's closing story |
| `data/cedict.json` | `build-cedict.mjs` | 11 MB dictionary, **gitignored**, built per deploy | `StoryReader` word lookup |
| `data/feed.json` | `refresh-feed.mjs` | ~50 recent videos (anything under 14 days old is kept past the cap) | `/reels` |
| `data/videos.json` | `import-video.mjs` | curated videos | `/video/:id` |
| `data/captions/<id>.json` | `refresh-feed.mjs`, `import-video.mjs` | tokenized cues per video | feed, `VideoPlayer` |

`rebuild-stories-index.mjs` runs by itself before `npm run dev` and
`npm run build`; the other scripts are run by hand.

Seven books are written to close lessons, most for the first words of an
HSK level: `laojie-hsk3` (老街故事, 20 chapters), `baishui-hsk4` (白水县的碗, 20),
`shenshu-hsk5` (没有写完的小说, 10), `jiguanlou-hsk6` (机关楼, 10),
`zhenshi-hsk7` (真有其事, 15), `youtong-hsk7` (一百二十个孩子, 10), which
carries on from the 16th lesson of HSK 7+, and `zhenshi2-hsk7` (真有其事（二）, 10),
from the 26th. Chapter n uses ten words in
`learnOrder`, starting at the 5(n-1)th of the level (or of the book's first
lesson, `from`), so any five words learned together share a chapter. The
middle three tell one story each, and every chapter opens with what happened
before. The HSK 7+ books are true, with sources in `data/stories/SOURCES.md`:
in both 真有其事 each chapter is an event on its own, 一百二十个孩子 is one long story. `check-stories.mjs
[book] [chapter ...]` checks them: every word used 3 times or more, and at
least 95% of the text made of words learned by then. Run it after editing
one. A new book goes in its `BOOKS`.

`haohao-hsk1` (你好，好好, 30 very short dialogues) closes the set first lessons:
chapter n has the five words of lesson n of `data/first-lessons.json` and no
character from a later one (`src/routes/firstStories.test.ts`). Change the list and
the chapters have to follow.

Read by scripts only, never shipped. The hand-curated ones are where to
correct a wrong meaning or reading, followed by rerunning the script:

| File | Used by | What it holds |
|---|---|---|
| `data/vocab-gloss-fixes.json` | `fix-vocab-glosses.mjs` | hand-picked English for a word |
| `data/vocab-pinyin-choices.json` | `fix-vocab-pinyin.mjs` | which reading, when CEDICT has several |
| `data/vocab-gloss-overrides.json` | `enrich-vocab.mjs` | English overrides at import |
| `data/sentences-overrides.json` | `import-sentences.mjs` | example sentence overrides |
| `data/tatoeba-english.json` | `import-tatoeba.mjs` | `{ id: English }` for good sentences by native speakers that Tatoeba has no English for; written with Claude |
| `data/wiktionary-edits.json` | `import-wiktionary.mjs` | `{ sentence: null }` leaves out a bad one, `{ sentence: { en, py } }` corrects it |
| `data/sentence-cuts.json` | `fix-sentence-cuts.mjs` | `{ id: its words }` for sentences that had a word in two pieces (报 到); run it after any script that writes a sentence file |
| `data/sentence-edits.json` | `fix-sentences.mjs` | `{ id: { zh?, en?, py? } }`: corrected sentences; a recorded one with other Chinese becomes `ada-<id>`, without the recording. Run it after any script that writes a sentence file, then `build-sentence-literal.mjs` |
| `data/tatoeba-first.json` | `import-first-sentences.mjs` | `{ id: English or null }`, the sentences for the first lessons, all read; English only where Tatoeba's doesn't fit |
| `data/tatoeba-rejects.json` | `import-tatoeba.mjs` | ids of bad sentences to leave out (names, wrong word splits, English that doesn't match) |
| `data/literal-glosses.json` | `build-sentence-literal.mjs` | short meaning of a word inside a sentence |
| `data/literal-measure-words.json` | `build-sentence-literal.mjs` | meanings after a number (杯 "cup") |
| `data/lookalike-pairs.json` | `build-lookalikes.mjs` | groups to add, pairs to exclude |
| `data/feed-channels.json` | `refresh-feed.mjs` | YouTube channels + resolved ids |
| `data/feed-blocklist.json` | `refresh-feed.mjs` (writes it) | failed video ids (3 attempts, expire after 100 days) |
| `data/feed-provider-usage.json` | `refresh-feed.mjs` (writes it) | monthly transcript credits used |

## Pipelines

### Word meanings and readings (manual, local, free)

The HSK source list has wrong tones and odd first meanings, so
`fix-vocab-pinyin.mjs`, `fix-vocab-english.mjs` and
`fix-vocab-glosses.mjs` correct `vocab.json` against CC-CEDICT. They
only print changes unless run with `--write`. The first English gloss
matters most: lists, hints and games show it.

A word in `vocab.json` has one reading, and its English should only hold
meanings of that reading. Other common readings go in
`word-readings.json`; `src/word-card/wordReadings.test.ts` checks them.

### Word-by-word sentence translations (manual, local, free)

`build-sentence-literal.mjs` gives each word of each example sentence
one short gloss. The first of these that has one wins:

1. After a number: `literal-measure-words.json`, or CEDICT's
   "classifier for…" → `(measure)`.
2. `scripts/lib/literal-context.mjs`: about 30 common words whose
   meaning depends on their neighbours (打 电话 "call", 打 球 "play").
3. `literal-glosses.json`.
4. `vocab.json`.
5. CC-CEDICT.

Only step 2 is code. A word with one plain meaning belongs in the JSON.
Rerun after changing `vocab.json`, since step 4 reads it.

### Feed refresh (automated, GHA cron — every 5 days)

```mermaid
sequenceDiagram
  autonumber
  participant Cron as GHA cron (08:00 UTC, every 5d)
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
    alt duration > 900s
      Node->>Node: skip + blocklist (too-long)
    else
      Node->>Chain: fetchTranscript(id)
      Chain->>YTAPI: try free (python)
      alt hit
        YTAPI-->>Chain: cues (0 credits)
      else miss / ip-blocked
        Chain->>SC: language=zh-Hans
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

### README video (manual, local, free)

`node scripts/reel/make.mjs` remakes `public/demo.mp4` in about three
minutes. It needs ffmpeg and a Chrome.

1. `record.mjs` plays a local build in a headless Chrome and saves every
   frame. `pageClock.js` runs the app's clock by hand and stands in for the
   backend, leaderboard and voice; `demoData.mjs` makes up the progress and
   the names. It finds buttons by their text and classes, so a changed
   screen can stop it with "nothing to tap".
2. `render.mjs` draws the video around them (`stage.html`, `stage.js`,
   `panda.js`), frame by frame.
3. `sound.mjs` makes the music and effects from nothing.

`timeline.mjs` says when each scene starts; picture and music both use it.

The player in the README is a copy that GitHub hosts, as it removes players
of other files. After a remake, drop `public/demo.mp4` (under 10 MB) into the
README editor on github.com and put the link it gives in the README. The
file's name is shown above the player.

### Deploy (automated, GHA)

```mermaid
flowchart LR
  P[push to main,<br/>or dispatched by the feed job] --> Chk[checkout]
  Chk --> Node[setup-node + npm ci]
  Node --> BC[build-cedict.mjs<br/>re-fetches from mdbg.net]
  BC --> V[vite build → dist/]
  V --> GH[GH Pages publish]
```

CEDICT is rebuilt fresh on every deploy because it's gitignored but
required by the stories reader's client-side word lookup.

## Frontend layout

`main.tsx` → `App.tsx` (hash router). Routes are thin; each hands its
work to a feature folder.

| Route | Page | Main folders |
|---|---|---|
| `/` | redirects to `/review` | |
| `/review`, `/review/session` | Words in Learn, flashcards | `review` |
| `/review/lessons`, `…/more`, `…/photo`, `…/session`, `…/jump/:lessonId?`, `…/summary/:lessonId` | lessons as towns, and photo text | `town`, `lesson` |
| `/review/sentences`, `…/session` | sentence practice | `sentence-practice` |
| `/review/sentences/replies/session` | build the reply to a line | `replies`, `sentence-practice` |
| `/review/games/mix-ups` | the pairs mixed up before | `mix-ups` |
| `/review/games`, `…/timed`, `…/lookalikes`, `…/select-all` | games | `games`, `timed`, `lookalikes`, `select-all` |
| `/library`, `/library/grammar` | Dictionary, the last tab in Learn | `library`, `sentences` |
| `/word/:id`, `/words/:bucket` | one word; a list of words | `word-card`, `similar-words`, `wordlist` |
| `/stories`, `/stories/:id`, `…/summary`, `…/questions` | stories | `stories`, `story-audio`, `story-english`, `story-quiz`, `coverage` |
| `/reels`, `/video/:id` | Reels and individual video links | `feed`, `video` |
| `/profile` | streak, charts, leaderboard name, log out | `profile`, `leaderboard`, `login` |
| `/leaderboard` | how members compare | `leaderboard` |

"Dictionary" is still called library in the code and URLs. "Not in HSK" shows the
other 110,000 or so words of CC-CEDICT instead; they have no progress and no page.
Lessons opens the road of towns, one per lesson, at the lesson to do now. That lesson is itself the
button that starts it (`town/NowStop.tsx`), and while flashcards are due it is only an outline:
`review/ReviewFirst.tsx`, fixed over the foot of the page, is the bright button then.
The bar at the bottom of a phone (`ui/TabBar.tsx`) has an icon for each group of `ui/pages.ts`: Learn (the road), Practice
(Review, Sentences, Games, Dictionary), Immerse (Stories, Reels) and Me (Profile, with Settings and sync beside its
title). The pages of Practice and Immerse are tabs at the top. There is no header on a phone, and no bar either on what
`isFull` lists (a lesson, cards, a game, one story), which have a way out of their own at the top, with the panda beside
it (`panda/ExitPanda.tsx`). A computer has the same groups in the header instead (`ui/Layout.tsx`). `--header-h` and
`--bar-h` (`index.css`) say how much of the screen they take, 0 where they aren't. Past lessons
(`/review/lessons/more`) opens from Profile, a lesson from a photo or with known words from Flashcards.
The old `/feed` and Saved gallery URLs redirect to `/reels`.

```mermaid
flowchart TB
  R[src/routes] --> F[Feature folders<br/>lesson, sentence-practice, timed,<br/>lookalikes, stories, feed, ...]
  F --> B[Shared pieces<br/>ui, word-card, sentences, speech,<br/>breakdown-drilldown, similar-words, games, feedback, panda, tap]
  B --> D[src/data<br/>useVocab, useProgress, useEnrichment]
  D --> J[(data/*.json)]
  D <-. sync.ts .-> AS[Apps Script Web App]
```

Rule from `AGENTS.md`: sibling features don't import each other; they
share through `src/data/*`, `src/ui/*` and the other shared folders.
Existing exceptions: `lesson` uses `review` (scheduling) and `stories`,
and several folders use helpers from `review`.

### Leaving a page by accident

`ui/leaveGuard.ts` asks "Are you sure?" before the header or the
browser back leaves a flashcard session, sentence round, lesson or story
that is under way. A page opts in with `useLeaveGuard(message)`; buttons
meant to leave navigate with the state `LEAVE`. Pages with nothing to lose
don't use it.

### Feature notes

- **Flashcards** (`review`): SM-2 (`sm2.ts`). Only flashcards rate a
  word; sentence exercises and games don't. An early right answer barely
  moves the schedule. After an "Again", the rest of that session only
  counts reviews (`missedThisSession`), so the word stays due tomorrow.
  Practice modes leave the schedule alone, except on "Again" and for words
  never studied before (`practice.ts`). A learned word whose wait has grown past
  180 days is done (`isDone`): no longer due, but still learned, and still in games,
  stories and lessons. That takes about six Good in a row, never a Hard. "Again", or
  going badly in a lesson, brings it back.
- **Words of earlier lessons** (`past-words`; the rules are in [docs/lessons/words.md](docs/lessons/words.md)): each
  word has a wait of its own, apart from SM-2, that decides when it comes back in a lesson. `wait.ts` is the formula,
  `order.ts` who comes first, `store.ts` keeps it in the word row's `data`, and `reading.ts` gathers the words read
  and saves them at the end of a part. Flashcard sessions record their answers, too. Practice and games don't.
- **Lessons** (`lesson`; the rules and reasons are in [docs/lessons](docs/lessons/README.md)): usually five words, each climbing flashcard → fill-in
  → build the sentence → translate, in five parts (`parts.ts`): up to fill-in,
  building, translating, a review with a game, then a story. One row and one run
  hold the whole lesson, and only
  that counts as completed or gets an award; a part is just `run.part`, with
  a stop after it (`PartDone.tsx`), where the next building in its town goes on, like on the road. A lesson begun when there were three parts
  is moved over when read (`toFiveParts`). Parts 3 and 5 open with a flashcard of
  each word (`opening.ts`); Again and Hard add two or one repeat cards
  respectively, and Again on the last of them another. Part 4 (`partFour.ts`, `routes/LessonPartFour.tsx`) has up to ten
  flashcards of other words learned or being learned, then
  a round of Timed (`timed/TimedRound.tsx`, shared with Games) up to half your best
  score. The round can be skipped and sets no records, and neither affects the award.
  Every other last step translates into
  English instead of Chinese, and every other fill-in hides its English
  (`stageItem`). `engine.ts` is a pure reducer. An
  unfinished lesson is saved in its row's `data`, so another device can
  carry on. To be harder than telling five words apart, fill-in choices are a
  word that looks like the answer, another lesson word and one that looks like
  that (`pickHard`, `looksLike`). Words you know from outside the lesson are
  mixed in too (`mixedReview.ts`), by preference ones that look like a lesson
  word: flashcards, which count as a review only if due, and sentences, only
  as fill-ins in part 1, which never affect the schedule. Neither affects the
  award. Between exercises come quick checks (`checks.ts`), once per word:
  its tones after the fill-in (every reading instead, if it has more than one, or what it means in
  a sentence, if it has several meanings, `routes/lessonMeaning.ts`),
  other words said the same after it is built into a sentence, and words close in
  meaning once it is finished: one kind in each of the first three parts. They only use words the learner knows or is
  learning (`routes/lessonCheck.ts`), and one that can't be filled is left out.
  They take no turn and don't affect the word or the award. The
  fire counts right answers in a row, whatever was asked: sentences, flashcards, checks,
  also of mixed-in words, the words of part 4's game and the questions about the story
  (`fire.ts`). A miss in the game costs only a life. On a flashcard Good and Easy add one, Hard neither adds nor costs, and
  Again puts it out, except at first sight of a new word. It is a flame on an orange bar from 5, a burning bar from 10, a beam from 15,
  from 20 a white gold black hole, whose light goes around at every right answer. A miss puts it out, also your own "Missed"; "Close" costs
  five. It is saved in
  `run.fire` across parts and devices, and the longest run ever in the row
  `streak:lesson`. `flames/` draws it on a canvas: one animation that goes on
  from exercise to exercise, calms down while you think, and only runs while there
  is a fire. The count, the bar and the fire move when the spark from your finger lands
  (`landing.ts`). Getting to 10 throws sparks, 15 streaks of light and 20 stardust
  (`src/fire/burst.ts`, once, over the whole screen; games too). The sounds and panda have a separate streak that leaves out
  self-grades and resets when the lesson opens. A word that
  misses two sentences or takes eight tries in a part is due tomorrow (`schedule.ts`). What is missed is asked again in the
  same part until it is right (`engine.ts`, `redo.ts`, `routes/useLessonRedo.tsx`), with at most one new sentence per word
  and exercise: see [docs/lessons/misses.md](docs/lessons/misses.md). A word
  rated Again on its first flashcard gets two fill-ins, if it has two
  sentences. Redoing a lesson
  prefers sentences it hasn't had (`lessonItem.ts`). Two words of a lesson build the reply
  to a question instead of putting a sentence in order, where one of their sentences has a
  question with at most two words not met yet (`lessonReply.ts`). The others build a sentence they
  hear, if there is a recorded one they can follow (`lessonListen.ts`); "Can't listen now" goes back to
  word order for the rest of the part. Sentences with a
  recording are favoured over ones the browser reads out
  (`sentence-practice/preferRecorded.ts`). For a word with several readings,
  two sentences in three or more use the one on its card, and the others share the
  rest by how common they are (`sentence-practice/readings.ts`). For one with several meanings, a third
  use another than the main one (`meaningsInUse.ts`), if it is taught up to the level you have reached
  (`data/reachedLevel.ts`, `word-card/taughtMeanings.ts`). The closing story (`pickStory.ts`) has
  the most of the lesson's words among those at least 95% readable by `coverage`, or 90% if none of those
  has any, so it can change as you learn more. Those of the last 20 lessons (row `extras`) are left out. With none that readable,
  the lesson finishes without one.
  A story with questions (`story-quiz`, so far 老街故事 and those that HSK 1 to 6 lessons pick) asks them once it is read,
  a missed one again after the others. The ones left are saved with the lesson.
  Neither the story nor its questions can be skipped, and the questions can be redone from the story (`routes/StoryQuestions.tsx`).
  A new learner starts with 30 set lessons by situation (`data/first-lessons.json`: hello,
  names, family, food), which `learnOrder` puts before everything else. After them
  `nextFive.ts` picks the next unseen words within the current HSK level,
  preferring the first word's section and then its wider theme; the last lesson of a
  level goes on into the next. Untagged
  vocabulary follows frequency order. Saved lesson IDs follow their original
  word order. Each lesson is a town (`src/town/`) with a building for each of its
  five parts: up once the part is done, a plan in clay lines for the one to do
  now, and a plot before that. The building of a part goes up at the stop after
  it (part 4 has none: the story comes straight after), and the recap shows the whole town. A finished town has flags, checks on its signs and
  two pandas; one still to come is all gray. The kind of town changes with every ten
  lessons (`route.ts`); its buildings follow from the lesson's id and its road
  from its place (`layouts.ts`, with a test that nothing overlaps), so nothing is
  saved. `routes/lessonRoad.ts` puts the towns in order, and a town's board opens
  the lesson's words. A building that stands has a sage outline and opens its part
  (`routes/LessonPartDetails.tsx`), to do it again: a run of its own (`lesson/replay.ts`) that is
  kept in `runStore.ts` on this device only and never changes the lesson.
  "Lesson from a photo" reads simplified Chinese from the camera or photo
  library with a local OCR worker. Learners can edit or paste text and select
  1–14 words. Only the selected vocabulary IDs are saved.
- Two things take the place of a mixed-in review, once per lesson each (`lesson/extras.ts`, picked in
  `routes/lessonExtra.ts`). A known word comes back for a meaning of a higher HSK level once that level is reached
  (花: flower, at HSK 2 also to spend; `routes/lessonBack.ts`): shown in part 1, asked in parts 2 and 3, never twice (the row
  `extras`). Until that lesson is through part 3 the meaning is locked: no lesson, practice or game uses a sentence of it
  (`word-card/meaningsHad.ts`). A meaning that gets another wording keeps its place through `data/later-meanings.json`. And one grammar question (`src/grammar-question/`): what a pattern means, or which of three word orders is
  right. Its sentences are listed in `data/grammar-questions.json`, picked by hand; all their words must be known. The first about each point explains it (`intro.ts`; those explained are `points` in the `extras` row).
- **Jumping ahead** (`routes/JumpTest.tsx`): the road shows every lesson to come. Tapping a lesson to come offers to do just that lesson, or to
  jump there by a test on the words before it (`placement/jumpTest.ts`). "Test my level" finds an HSK level instead
  (`placement/levelTest.ts`). A jump (`lesson/jump.ts`) marks the lessons before as complete and their words as learned, with
  a wait that never comes due. Each row carries the time of the jump in `data`, so skipped lessons are known: "Reset progress to here"
  on one puts it and the skipped ones after it back, and leaves what was really done. A lesson under way is then set aside until it is opened again. "Now" and "Jump to HSK n" (`routes/RoadFoot.tsx`)
  show at the bottom, over the flashcards due, once the lesson to do now is scrolled out of sight. The jump goes to where that level starts, which has a button for the test.
- **Many flashcards due** (50, `MANY_DUE` in `routes/LessonTown.tsx`): the panda by the lesson to do now holds a stop sign
  and its bubble starts the review. The part to do now is gray, but can still be started.
- **The start of the road** (`town/RoadStart.tsx`): a panda hiking up to the sign, above the first town and not one of
  the places on the road. An account at its first lesson opens at the top of the page, to see it.
- **The end of the road** (`town/RoadEnd.tsx`, `routes/JourneyEnd.tsx`): a palace after the last lesson, in gray lines until
  every lesson is done. Then the congratulations show, once on all devices (the row `road:end`), and again when it is tapped.
- **Sentence practice** (`sentence-practice`): fill-in, word order, listen,
  translate. Listen is word order with the sentence played instead of shown in English, only
  for those with a recording; one wrong tile sounds like the word where a word already met does
  (`listenDecoys.ts`). A miss brings the sentence back at the end, then a different
  one. Words that need it most come up more (`review/need.ts`).
  A section and HSK levels narrow any choice of words, by the level of the word, not of the sentence (`deck.ts`).
  Choices of a fill-in and tiles of word order that weren't met yet have their pinyin and a
  short meaning, as a tap picks them, unless that is turned off in Settings (`wordHints`); then
  a Hint button shows them. In a fill-in they are lines under the choices with every meaning, and a tap opens
  the card (`NewWords.tsx`). The words of its sentence have none: a tap opens their card.
  Until a question is answered (also a reply or a mix-up) only new words have the dotted line.
  Tiles can be dragged as well as tapped (`WordTiles.tsx`, `useWordDrag.ts`): the word follows the finger, a gap shows where it
  would land (`dropSlot.ts`), and let go below the sentence it goes back.
  The English of a fill-in always starts hidden.
  Once answered, the sentence with its sound, pinyin and English takes the place of the question (`SentenceReveal.tsx`),
  so nothing has to be scrolled to; typed ones keep the question. Right below, also in lessons, a line says what a pattern means whose words don't tell (什么都 = everything, `sentences/patterns.ts`,
  hand-picked); a tap opens the grammar note.
- **Replies** (`replies`): a question, and tiles to build its reply, with a tile or two that don't
  belong. It is word order (`sentence-practice/WordOrder.tsx`) with the question in place of the English.
  Not tied to a deck: only pairs with at most two words not met yet, longest not seen first
  (seen on this device). A miss comes back once at the end.
- **Mix-ups** (`mix-ups`): a wrong answer that looks or sounds like the right one, in Look-alikes, a fill-in or a
  sentence built from tiles, is saved as a pair (the row `mixups`, the latest 60). It is asked again from the next day, in
  a sentence with only those two to choose from, at most once a day, and is done after three days right with no miss in
  between. Up to three take the place of a card each in part 4 of a lesson (`routes/lessonMixUps.ts`), and Games has a
  tile for them from four pairs on. Never changes a word's schedule.
- **Games**: `games` holds what they share (word filter, answer
  language, sound, short meanings, three lives). `timed`, `lookalikes`
  and `select-all` are the games. They never change word progress. Answers in English are the
  first meaning in the dictionary, or a shorter one from `shortMeanings.ts`,
  used only here; a test fails when a word's answer is too long. Timed goes through every
  word chosen; look-alikes is how many you get before the time is up, with what
  you mixed up compared at the end. Select all has no clock: tap every word that
  sounds like "shi", every way to say 还, every word similar in meaning to 高兴, or every meaning of 花 taught up to the highest level chosen, until the
  lives are gone or nothing is left to ask. Its rounds (`select-all/rounds.ts`)
  only use words in the pool, and never offer as wrong a word or reading that could
  pass as right. It is not on the leaderboard. Right answers earn more: in timed a life back
  every 10, in look-alikes 5 seconds every 5 and a life back every 15. A second per
  right answer means only a perfect player that quick could go on forever; the
  numbers are at the top of `timed/game.ts` and `lookalikes/round.ts`. What was
  earned rises from the answer (`EarnedLabel.tsx`), with its own sound in place of
  the right one: for time, for a life, or for both at once (`earned.ts`). A question
  that would earn something has a gold outline for a life, silver for time only
  (`Shine.tsx`). Right, it lights up; any other right answer gives the card a plain
  sage outline, and every wrong one a rose one.
  From 5 right in a row the number is on the card's corner (`games/streak/`), and at 10
  fire runs around the card, at 15 a beam, at 20 white gold: the stages and colors
  of a lesson's fire (`src/fire/` has what the two share). It takes the outline from a
  prize, starts at 0 in every game, and is only for show: no points, and prizes still
  come from right answers overall. Select all has no card, so it only shows the number.
  From 10 the card has a faint tint that
  breathes, and the word of a right answer and its button take the color too,
  unless it won a prize, which shines in its own metal. A right answer is one soft swell; keep it well under three flashes a second. It is the one chance: missed, the next
  comes as many right answers further (`tally` in `lives.ts`). In each game
  `prizeOf` says what the question would bring, by trying a right answer, and
  `prizeWon` what it did.
  `scores.ts` keeps the most right in each
  (the faster one wins a tie), saved after every answer, and the
  lowest average time per right answer, saved when a game ends with at least
  10 right. The rows are `game:timed`, `game:lookalikes-1m` and `game:select-all`, plus
  `…:<level>` for the lowest HSK level among the words that came up, so harder
  ones may be mixed in but not easier ones. The leaderboard's 6+ also takes in
  games with only HSK 7 words. (`game:lookalikes` holds
  old scores from rounds without a time limit; nothing reads it.)
  Timed has no pause, as that would be time to look a word up: leave the app and
  the word falls on by the time of day (`FallingWord.tsx`). At most one word is
  lost, as the next one waits until you are back.
  **Music** plays while a game runs: `useGameMusic(playing, pace)` is all a game
  needs, with `pace` from 0 (calm) to 1. In timed that is `paceOf`, which also
  sets how fast words fall; in look-alikes, how far the clock is down or how many
  are right. `musicNotes.ts` says what to play at each step, `music.ts` keeps the
  beat, glides to a new pace and gets quieter for a miss or a word read aloud. It has its own setting on the
  Games page.
  `GameEnd` plays a sound when a game ends and shows "Game over" (out of lives)
  or "Completed" (time is up, or everything right) in the empty part of the
  header, or at the top of a phone. Render it first in a fragment both in the game and in its results, so
  the message carries over from one to the other.
- **Stories** (`stories`): split into words in the browser with
  `cedict.json`. Over 4,000 characters, a story opens in parts
  (`storyParts.ts`) to keep phones fast. Turning a part saves your place in
  the `reading:` row; with one saved and not marked read, a story is in
  progress (`storyPlaces.ts`), which the gallery can filter by and reset.
  A lesson's closing story asks for one part: Done, on every part, saves the
  next one as your place and shows the summary of that part (`?part=`).
  `pickStory.ts` only counts a long story's words that are in most parts.
  `coverage` scores how much of
  a story you can read, by character. Tapped words
  (`useLookups.ts`) lead the summary page.
- **Story English** (`story-english`): EN at the end of a paragraph shows its
  English in the shared bottom sheet. Paragraphs without translations have
  no button. To add more:
  `story-english.mjs next` prints a batch of a fixed size, `save` checks the
  translated batch and stores it, `check` shows how much is done. Editing a
  paragraph drops its English until it is translated again.
- **Read-along** (`story-audio`): `pieces.ts` cuts text into sentences,
  `player.ts` reads them in turn, `charClock.ts` follows each character,
  `usePartsPlayer.ts` carries on into the next part.
- **Speech** (`speech`): the device's own voice (`speechSynthesis`).
- **Answer feedback** (`feedback`): a sound for each right or wrong answer,
  made with Web Audio. `audio.ts` holds the one audio context, also for the
  tap sounds and the game music; call `wakeAudio` in a tap if the next sound may
  come without one.
  Each right one in a row is a step higher, up to the tenth, and every fifth runs
  further; a miss or a new round starts over. The pick
  pops or shakes with `.animate-right` and `.animate-wrong` (`index.css`); in
  games the question box shakes too. Only for answers the app judges itself:
  never for flashcard ratings or Missed / Close / Got it. A silent phone stays
  silent until a word has been read aloud. "Sound effects" turns the sounds
  off, in Settings, during practice and on the Games page.
- **Panda** (`panda`): the one in the header, or beside Exit on a phone, reacts to the same answers as the
  sounds: a nod and a smile, or a startled face. The fifth right one in a row
  drops its ears, and the outline between them, onto its eyes as sunglasses,
  which stay on until a miss.
  `answerSound` tells it (`countAnswer` when another sound plays instead).
  `moves.ts` gives the pose at a time in ms, `mood.ts` holds what it is doing.
  `PandaCheer` is a large one for a perfect lesson or a game that was won.
- **Tap feedback** (`tap`): `press.ts` listens to every tap in the app, so a new
  button needs nothing: it shrinks a few pixels and springs back, to the end
  however short the tap. Two attributes say more:

  | `data-tap` | For | Motion |
  |---|---|---|
  | (none) | buttons, chips, tabs, answers | shrinks and springs back |
  | `drop` | tiles that open something | also a drop from the finger; the page opens no sooner than 0.12 s after the touch, so it is seen |
  | `shape` | a drawing: a building of a lesson town | shrinks and flashes in its own outline (`.tap-flash`); `data-shape` is its id, as a button lies over it |
  | `shine` | the banner of a great lesson | shrinks and a band of white and its color sweeps over (`shine.ts`); opens no sooner than 0.18 s after the touch |
  | `glint` | the lesson to do now, its circle and pill as one, and the banner of a perfect lesson | the same, and a star flares: on the shades of the panda, if there is one; 0.24 s |
  | `tint` | words in a text, rows in a list | a tint, nothing moves |
  | `card` | a link stretched over its card with `::after` | a tint on the card |
  | `none` | what is dragged | nothing |

  The drop and the tint are sage, and clay on a clay background (`index.css`, `tap/clay.test.ts`).
  In the town of a perfect lesson the drop is gold, of a great one silver (`LessonTownView.tsx`).

  | `data-sound` | For | Sound |
  |---|---|---|
  | (none) | everything else: filters, sizes, all of a lesson, game or review | silent |
  | `open` | menu entries, tiles | a deep drop |
  | `pick` | tabs, switches in Settings | a tick, for a switch up when it turns on and down when off (from `aria-checked`) |

  Keep it that way: the more often something is tapped, the less it should do.
  The Practice pages share a frame (`ui/LearnLayout.tsx`) that holds their tabs, and Stories
  and Reels another (`ui/MediaLayout.tsx`), so the highlight can slide. Other pages fade in (`PageFade.tsx`, opacity only, as a
  transform would move the bars fixed to the bottom). Popups get `.dim` and
  `.rise` (`index.css`) and close at once. `Rings.tsx` is for rare moments: a new
  high score, a perfect or great lesson. With Reduce Motion on, only colors, fades
  and sounds are left. "Tap sounds" in Settings turns the sounds off.
- **Colors and light mode** (`src/theme/`): `colors.css` goes on top of the
  shared dark tokens. It adds clay and holds the light look, under
  `data-theme="light"` on `<html>`. Sage is right, learned, the main action and
  where you are. Clay is still to learn, starred, almost right, what you
  earned and the lives in a game, never a main button or link. Rose is wrong,
  blue is easy. Gold and silver are only for a game question that earns a life or
  time, and for the sign of a perfect or great lesson in the town. `--mark` is the clay for shapes and large numbers, `--highlight`
  the one for text. The choice (dark, light or as the device) is in localStorage
  under `theme.v1` and isn't synced; a script in `index.html` sets it before the first paint. A new
  color goes into `colors.css` in both looks and gets a name in the `@theme` of
  `index.css`. Tests fail when text gets too pale in either look and when a
  component has a color of its own.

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
  App->>App: optimistic write to memory + localStorage
  Note over App: debounced flush, single-flight
  Note over App,AS: Login popup
  App->>AS: POST {action:"auth", password}
  AS-->>App: {ok:true} or {code:"unauthorized"}

  App->>AS: POST {action:"progress", password, data:[rows]}
  AS->>AS: hash+check password<br/>LockService for atomic append
  AS->>Sheet: upsert rows (newest-wins on updated_at)
  AS-->>App: {ok:true, written:N}

  Note over App,AS: Reconcile on mount / every ~60s
  App->>AS: POST {action:"read", password}
  AS-->>App: full snapshot
  App->>App: merge with pending writes by updated_at
```

On the device, rows are kept in localStorage in a packed form (`data/packRow.ts`), as a browser on an
iPhone has only about 5 MB for it. Everything finished, with five years of activity, is about 3.7 MB. A new
field of a row goes at the end of `FIELDS` there. The sheet has plain columns.

Enrichment (word breakdowns: meaning/sound components, memory hooks)
is not in the sheet: it's static `data/enrichment.json`
(`{ [vocabId]: Breakdown }`), written by `scripts/enrich-batch.mjs` /
`scripts/import-makemeahanzi.mjs` via `scripts/lib/enrichment-file.mjs`
and fetched lazily by `useEnrichment`. The memory hooks of single
characters are written by hand and added with
`scripts/import-char-hooks.mjs`, which takes the parts from Make Me a
Hanzi (`scripts/lib/mmah.mjs`) and refuses a hook that names a part the
character doesn't have. Characters that aren't HSK words go to
`data/char-breakdowns.json`. The hooks of longer words are also written
by hand and added with `scripts/import-word-hooks.mjs`, which refuses a
hook that leaves out one of the word's characters. It also corrects what
each character means in that word: 占 is "occupy" in 占有, not "to divine".

"Easily mixed up" on word pages, in the word popup and under flashcards
comes from `data/similar-words.json`. The notes on when to use which word are
written by hand and added with `scripts/import-similar-words.mjs`. It finds
the sentence for each word in the app's own sentence files, and a note can
name another one when the first shows the wrong sense.

The grammar browser (`/library/grammar`) shows one HSK level at a time. HSK
1–2 points come tagged in the sentence corpus. For HSK 3 and up the points are
those of the official list; their English names and notes are written by hand
and added with `scripts/import-grammar-notes.mjs`, which finds the sentences in
the app's own files by a rule per point (a word or a pattern). 53 points, most
of them spoken patterns, have no sentence yet and show only the note.

The sheet:

- **`progress`** — `id | starred | status | ease | interval_days | reps
  | due | last_reviewed | review_count | correct_count | updated_at`.
  SM-2 flashcard state per vocab card. Written often; read every
  ~60s to reconcile across devices.
  Non-vocab rows share the table by id prefix: `story:<id>` (stories read),
  `reading:<story id>` (open part and
  looked-up words of a story), `lesson:<word ids>` (lessons: see `lessonRows.ts` and `lessonResults.ts` for how results
  and the Great / Perfect award fit in the count columns),
  `game:<name>` (best score, in `correct_count`), `day:YYYY-MM-DD` (daily
  activity: optional `cards_done` / `sentences_done` columns, blank on
  other rows). `src/data/activity.ts` records day rows from review,
  sentence practice and story mark-read; `src/data/streak.ts` turns
  them into current / longest streak.
  `profile:name` and `profile:stats` are what a leaderboard member shows.
  The optional `data` column holds JSON on `lesson:`, `reading:`, `game:` and
  `profile:` rows (`src/data/rowData.ts`). Without it, those stay on the
  device, and the leaderboard refuses you. A word's row has `{"jump": ms}` there if it was skipped ahead
  over, and `past`: `w` its wait in days, `r` its last six answers, `t` and `s` when it was last answered and read.

While the sheet is loading, saving waits for it, and changes made meanwhile
are applied again on top of any newer row. If it can't be loaded, saving goes
ahead. Otherwise the newest version of a row wins.

"Reset progress" on the Profile page (`profile/startOver.ts`) loads the sheet, then overwrites every
row but `profile:` ones with `status: "erased"` and blank fields, as a sheet can't lose a row. The app
drops such rows when it loads them, so they are gone on every device.

Key client-side pieces (in `src/data/`):

- `auth.ts` — login state (`auth.v1`: profile, backend URL, password)
  in one localStorage key; logged in ⇔ URL + password.
- `sync.ts` — thin HTTP client over the logged-in URL; password-gated
  POSTs to read and write, `checkAuth` (POST `auth`) for
  login.
- `useEnrichment.ts` — lazy fetch of `data/enrichment.json` (`?url`
  asset), cached in module memory.
- `useProgress.ts` — offline-first: writes land in cache + pending
  queue immediately, flushed in debounced 200-row chunks. Unsent
  writes persist across tab close. Use `batchProgress` for many updates
  at once: each save rewrites every row, so thousands of separate ones
  freeze the page.
  A write rejected as unauthorized clears the password, which reopens
  the login popup; pending rows flush after re-login.

Profile (`src/profile/` + `routes/Profile.tsx`): streak and total
tiles, Perfect and Great lesson counts, game records, 30-day activity chart, the stories growth chart, a once-a-day
`StreakBanner` (mounted in `App.tsx`), and Switch profile,
which opens the login popup.
Tapping or dragging across either chart picks a day and shows its
amounts: `src/ui/DayChart.tsx`, which the story summary's growth chart
uses too.

Login UI (`src/login/`): `LoginGate` (mounted in `App.tsx`) shows the
`LoginModal` until logged in, and it can't be closed. "Switch profile" on `/profile` opens
the same popup over the page: you stay logged in, with no password asked, until
someone else has logged in. Named profiles → URLs
live in `src/login/profiles.ts`. `/profile` shows the active profile
and logs out with `leaveAccount.ts` (flush → reset progress cache → clear
auth). Switching in the popup does that too, then reloads the page, as a
session may be under way with the other account's words. Settings is
a popup (`src/settings/SettingsModal.tsx`), not a route, so opening it
never unmounts a session. From Profile or the header it lists everything. Flashcards,
sentence practice, lessons and the story reader also have a
`SettingsButton` at the end of their top row, which shows only what affects
that screen. To give another screen one, list its settings in
`src/settings/places.ts` and add the button. Settings for games are on the
Games page (`src/games/GameSettings.tsx`), as a game is timed.

localStorage holds only per-device settings (sound, speeds, filters, feed
position, …), the login, and the offline copy of progress with its unsent
writes. Anything else worth keeping belongs in a progress row.

Setup for new devices: `scripts/apps-script/SETUP.md`.

## Leaderboard

A second sheet and script, shared by everyone
(`scripts/leaderboard-script/Code.gs`, URL in `.env`). Everyone who logs in
as Timo, Shay or Demo is on it. Timo and Shay can take another username there;
Demo can't. Custom URL users have one name, a username, asked for at their first
login (`data/ownUsername.ts`, row `profile:username`, which nobody else can read).
They join under it on the Profile page, with the leaderboard's password.

```mermaid
sequenceDiagram
  participant App as React app
  participant P as Member's own script + sheet
  participant L as Leaderboard script + sheet
  App->>P: save profile:name / profile:stats (password)
  App->>L: POST {action:"refresh", url} (no login password, no totals)
  L->>P: GET url?action=profile
  P-->>L: { name, stats }, or null if they have no name
  L->>L: check, then add / update / remove the row for url
  L-->>App: listed, removed, hidden, or why not
```

The leaderboard reads a member's totals from their own backend and ignores
whatever the caller sends. Backend URLs are public, so this is what keeps
others from changing your row. Adding a URL that isn't listed takes the
leaderboard's own password (its hash is the script property
`JOIN_PWD_HASH`), except for those
in `NO_PASSWORD`, which must match `login/profiles.ts`. One row per URL; names are unique whatever
their capitals, spaces, `_` or `-`. Both scripts are `@OnlyCurrentDoc`; only
the leaderboard's may contact other addresses.

In `src/leaderboard/`:

- `publicProfile.ts` — the two rows. Two, so a device with an old copy can
  save its totals without bringing back an old name. `joining` next to the
  name means the leaderboard hasn't accepted it yet; `was` is the one it still
  lists.
- `join.ts` — take the login name (`login/profiles.ts`), or another one typed
  on Profile. `publish.ts` — save, ask for a refresh, then settle the new name
  or go back to the old one. Demo's name is fixed in the app, as its password
  is public.
- `joinPassword.ts`, `PasswordDialog.tsx` — ask for the leaderboard's password
  and check it. Kept in memory only, and sent only while joining.
- `keepPublished.ts` — gets you on the leaderboard and publishes changed totals
  by itself, at most every two minutes. Fed by `routes/ProfilePublisher.tsx`, mounted in `App.tsx`.
- `rank.ts` — ranking, in the browser: top 10 plus your own row.
- `Board.tsx` — used by `/leaderboard` and the Games tab.

The totals come from `routes/useProfileTotals.ts`, which the Profile page also
uses. Tests run the real scripts over `scripts/lib/fake-google.mjs`.

## Deploy

- `.github/workflows/deploy.yml` — runs on every push to `main`,
  builds (`npm run build`) and publishes `dist/` to GitHub Pages.
- `.github/workflows/refresh-feed.yml` — runs every 5 days on cron,
  executes `refresh-feed.mjs`, commits `data/feed.json`
  + `data/captions/` + bookkeeping back to `main`, then explicitly
  dispatches `deploy.yml` via `gh workflow run` (the bot's
  `GITHUB_TOKEN` push wouldn't otherwise trigger it).

Features are built on a branch and merged to `main` (see `AGENTS.md`).
Pages serves one site, so only `main` publishes.

## Tests

`npm test` runs both kinds and builds in between. The deploy runs it too, and a
failure stops it: the site stays as it was.

- **Unit tests** (`npm run test:unit`, vitest): next to the code they test, and
  for the two Apps Scripts in `scripts/`.
- **Feature tests** (`npm run test:e2e`, Playwright with WebKit at iPhone size, in
  `e2e/`): only what must never break, not how things look or sound. Every page
  opens, login, a flashcard session, the sentence exercises, a whole lesson, both
  games, a word card in a story, settings after a reload, progress made offline,
  on two devices or before switching profile.

`e2e/phone.ts` gives each test a phone that is logged in, and a Google that is the
real Apps Scripts over sheets in memory (`scripts/lib/fake-google.mjs`). Nothing
reaches the internet. `e2e/answers.ts` finds the right answers in the app's own
data. When one fails, `npx playwright show-trace` with the file it names replays it.
On a new machine run `npx playwright install webkit` once.
