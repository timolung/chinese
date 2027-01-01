# chinese

<table align="center"><tr><td>

https://github.com/user-attachments/assets/f06eac07-cb48-4342-a232-791e22647876

</td></tr></table>
<p align="center">
  Press play, then unmute it ·
  <a href="https://timolung.github.io/chinese/">Try it</a>: log in as Demo, password <code>demo</code>
</p>

Personal Chinese learning site, built around the HSK 3.0 word list
(levels 1 to 9, about 11,000 words).

- **Learn**: SM-2 flashcards, lessons as small towns, lessons from photo text,
  sentence practice, and games.
- **Dictionary**: every word with its breakdown, example sentences and
  audio, plus a grammar browser for every level.
- **Stories**: about 1,100 chapters from HSK 1 up, with tap-to-define,
  read-along, and how much of each one you can read. Long ones open where
  you left off.
- **Reels**: subtitled Chinese shorts, refreshed every 5 days.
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
  CC BY 4.0 corpus). For HSK 1 to 6 the meanings were grouped, ordered and
  partly reworded with Claude.
- Sentences and audio:
  [no7z/hsk-sentences-audio](https://github.com/no7z/hsk-sentences-audio)
  (MIT code, CC BY-SA 4.0 data). About 9,600 more, read out by the
  browser's own voice: from [Tatoeba](https://tatoeba.org) (CC BY 2.0 FR;
  each one's page is `tatoeba.org/sentences/show/<id>`, its id without the
  `tat-`; the English of about 900 was written with Claude), and from
  [Wiktionary](https://en.wiktionary.org) (CC BY-SA 4.0; `wik-` ids). About 2,900 more (`ada-` ids) were written
  with Claude around how a word is used in Wiktionary's examples, the
  stories or CC-CEDICT, and are shared under CC BY-SA 4.0.
- How common each word is: [SUBTLEX-CH](https://www.ugent.be/pp/experimentele-psychologie/en/research/documents/subtlexch),
  from film subtitles (Cai, Q., & Brysbaert, M. (2010). SUBTLEX-CH: Chinese Word and Character Frequencies Based on
  Film Subtitles. *PLoS ONE*, 5(6), e10729).
- Dictionary: [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict).
- Grammar points for HSK 3 and up: the official list, from
  [ivankra/hsk30](https://github.com/ivankra/hsk30) (MIT code). The English
  names and notes were written with Claude, and so were the notes for HSK 1 and 2.
- Character breakdowns:
  [Make Me a Hanzi](https://github.com/skishore/makemeahanzi).
- Stories: [graded-readers](https://github.com/lbm364dl/graded-readers)
  and [Chinese Wikisource](https://zh.wikisource.org). The graded-readers
  stories for HSK 1 to 3 keep that project's books and chapters, but most
  of their text was written again with Claude from the classics and tales they
  retell, and the rest corrected, because the Chinese had mistakes. The ones for
  HSK 6 were corrected with Claude in the same way, and the books of poems
  (诗经, 唐诗, 楚辞) written again. *Old Street Stories*
  (老街故事), *The Bowls of White Water County* (白水县的碗), *The Unfinished
  Novel* (没有写完的小说) and *The Clockwork Tower* (机关楼) were written with
  Claude for this app's lessons. So were *It Really Happened* (真有其事) and
  *The Hundred and Twenty* (一百二十个孩子), but they retell true events:
  [their sources](data/stories/SOURCES.md).

## License

MIT
