# Which sentence

Picked in `src/routes/lessonItem.ts` and `src/sentence-practice/pickSentence.ts`, in this order:

1. **It fits the exercise** (length and level, `fitsType`).
2. **It uses a meaning the learner has had.** Sentences with a locked meaning are left out everywhere.
3. **It is new to the learner**: not used in this lesson, nor in earlier times through it if there is an easy enough one.
4. **It has the fewest unfamiliar words.** One more is fine for a natural recording. In the first lessons easy comes
   before recorded.
5. **It has the words furthest past their wait** ([words.md](words.md)), between sentences that are equal so far.

The second blank of a fill-in is the known word furthest past its wait, and counts as an answer on that word.

Any number of unfamiliar words is allowed when nothing easier is left, or many words would never be
translated. Replies and heard sentences have at most two; replies in the first lessons have none.

## Meanings and readings

- With several open meanings, about a third of the sentences use another than the main one.
- After a miss, the new sentence keeps **the meaning that was missed**.
- For a word with several readings, at least two in three use the one on its card.

## Adding sentences

They go in `data/more-sentences.txt`; run `node scripts/import-more-sentences.mjs`. Which meaning a sentence uses is in
`data/word-meanings.json`. Every meaning taught up to HSK 6 should have a sentence.
