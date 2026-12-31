# Which words, and in what order

A lesson has **five new words**.

1. **The first 30 lessons are set by hand** (`data/first-lessons.json`): hello, names, family, numbers,
   food. The most common words (了, 是, 在) are poor ones to begin with. A word already known is made
   up for by the next one on the list.
2. **After them, by HSK level**, and within a level the most common first (`learnOrder`).
3. **Grouped by topic** (`src/lesson/themes.ts`): the next unseen word leads. The other four are from its
   section, then its wider theme, then the rest of the level. The last lesson of a level goes on into
   the next.

Words of a lesson in progress are kept out of the next one. The town road shows the same order, and jumping
ahead marks the words before as learned.

## Words with several meanings

A word is taught **once, for its main meaning**. HSK lists are not split up by meaning.

- Meanings of the word's own HSK level come with its lesson.
- A meaning of a higher level is **locked** until its own lesson: 等 is only "to wait" until it comes back for
  "and so on" at HSK 2. Being at that level isn't enough. Lessons, practice and games all follow this
  (`src/word-card/meaningsHad.ts`).
- Once the level is reached, one such word comes back per lesson (`src/routes/lessonBack.ts`), lowest level first,
  each meaning once. It says "A word you know, with a new meaning". It is shown in part 1 and asked in
  parts 2 and 3, always about the new meaning. After that lesson either meaning can come up.
- If a meaning gets another wording, map the old one to it in `data/later-meanings.json`, or learners lose it.

New meanings in the data join by themselves.

## Words from outside the lesson

Mixed in so it isn't always the same five (`src/lesson/mixedReview.ts`, `src/routes/lessonReviewItem.ts`). Picked at
random, more often those being learned and those missed more. For cards, and every second sentence, ones that look
like a lesson word come first.
