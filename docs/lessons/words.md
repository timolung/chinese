# Which words, and in what order

A lesson has **five new words**.

1. **The first 30 lessons are set by hand** (`data/first-lessons.json`): hello, names, family, numbers,
   food. The most common words (了, 是, 在) are poor ones to begin with. A word already known is made
   up for by the next one on the list.
2. **After them, by HSK level**, and within a level the most common first (`learnOrder`).
   Common means when people talk: its rank in film and TV subtitles. Written text puts 发展 long before 谢谢.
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

Mixed in so it isn't always the same five, and so words of earlier lessons come back before they are forgotten
(`src/lesson/mixedReview.ts`, `src/routes/lessonReviewItem.ts`, `src/past-words/`).

**Each word has its own wait**, in days, apart from the flashcard schedule:

- It starts at 1 day for a word being learned, and at the flashcard's wait for one already learned.
- **Right**: 1.3 to 3 times the days since the last answer, more the better the last six answers went (newer ones count
  more). Always right is about 1, 3, 9, 27 and 81 days, and 180 at most.
- **Wrong**: a third, from 1 to 3 days.
- **Read** in a story, in another word's sentence, or right in the lesson's Timed: the days before it count half. A word
  tapped in the sentence doesn't count as read.
- Only the first answer counts, not being asked again after a miss. "Due today" never changes by this.

**The word the most times over its wait comes first.** A common word goes up to 10% ahead, a rare one 10% back. Then:

- Words less than 60% right lately get at most 1 of the 5 cards, 2 of the 8 sentences and 3 of the 10 cards in
  part 4, while there are others. Without that they take every place.
- For cards, and every second sentence, one that looks like a lesson word goes first once its wait is over.
- Words still waiting come up in the lesson's Timed, as the second blank of a fill-in, and decide between equally good
  sentences and stories.

The numbers are in `wait.ts` and `order.ts`. Sentence practice and Games don't use them.
