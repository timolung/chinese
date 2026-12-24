# chinese

Personal Chinese learning site, built around the HSK 3.0 word list
(levels 1 to 9, about 11,000 words).

- **Learn**: SM-2 flashcards, five-word lessons, sentence practice, games.
- **Dictionary**: every word with its breakdown, example sentences and
  audio, plus a grammar browser.
- **Stories**: about 1,100 chapters from HSK 1 up, with tap-to-define,
  read-along, and how much of each one you can read.
- **Feed**: subtitled Chinese shorts, refreshed every 5 days.
- **Profile**: streaks, totals and charts, and a leaderboard.

It is a static React app on GitHub Pages. Progress syncs through a Google
Apps Script to a private Google Sheet, one per person. The site opens with
a login popup: pick a profile (Timo, Shay, Demo, or a custom backend URL)
and enter its password.

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for how it fits together: data
files, the scripts that make them, the frontend and the sync.

## Dev

Requires Node 22+ (see `.nvmrc`).

```bash
nvm use
npm install
node scripts/build-cedict.mjs   # once: downloads the dictionary stories use
npm run dev
```

`npm run build` typechecks and builds to `dist/`. For tests, see
[Tests](./ARCHITECTURE.md#tests).

Pushing to `main` deploys.

## Your own backend

Follow [`scripts/apps-script/SETUP.md`](./scripts/apps-script/SETUP.md),
then log in with **Custom URL**.

The leaderboard is a separate sheet and script, set up once by its owner:
[`scripts/leaderboard-script/SETUP.md`](./scripts/leaderboard-script/SETUP.md).

## Data

Everything is committed under `data/` except `cedict.json`, which each
deploy builds. [Static data files](./ARCHITECTURE.md#static-data-files)
lists every file, the script that makes it, and where to correct a wrong
meaning or reading.

`enrich-batch.mjs` and `tag-sections.mjs` call the Claude API and cost
money. The other scripts don't use it.

## Attribution

- Words: [krmanik/HSK-3.0](https://github.com/krmanik/HSK-3.0) (MIT code,
  CC BY 4.0 corpus).
- Sentences and audio:
  [no7z/hsk-sentences-audio](https://github.com/no7z/hsk-sentences-audio)
  (MIT code, CC BY-SA 4.0 data).
- Dictionary: [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict).
- Character breakdowns:
  [Make Me a Hanzi](https://github.com/skishore/makemeahanzi).
- Stories: [graded-readers](https://github.com/lbm364dl/graded-readers)
  and [Chinese Wikisource](https://zh.wikisource.org).

## License

MIT
