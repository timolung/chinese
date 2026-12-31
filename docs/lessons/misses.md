# After a wrong answer

**Everything is asked until it is right.** A wrong answer goes to the back of the queue. The rules are in
`src/lesson/engine.ts` (the word itself) and `src/lesson/redo.ts` (the queue).

| Missed | Right away | Then, until right |
|---|---|---|
| Flashcard | | After the other flashcards, not at the end of the part |
| Fill-in | Its flashcard, then **one** new fill-in | The missed one, at the end of the part |
| Build, reply or listening | **One** new sentence | The missed one, at the end of the part |
| Translation, missed or close | Nothing | The same one, at the end of the part; Skip ends it |
| Tones and other quick checks, grammar, returning meanings, mixed-in sentences, mix-ups | Nothing | The same one, at the end of the part |

A fill-in with any blank wrong is a miss, also when the word it was for is right. If another wrong blank is one of
the lesson's words, that word's flashcard is shown right away, too.

## Caps

- **One new sentence per word in each exercise.** If the new one is missed too, there is no third: both come
  back at the end of the part. This is what keeps a hard word from going on forever.
- There is no new one if the word has no other sentence with the same meaning.
- Repeats of what was missed have no cap. The answer has been seen by then, so they end quickly.
- In part 4 the end is before the round of Timed.

Fill-ins get the most practice after a miss, as they help most to understand a word. Translations get the least, as they
are optional.

## What a miss costs

- **The fire** goes out; a translation that is close takes five off. Not knowing a new word at first sight costs nothing, nor does
  skipping. A right redo counts again.
- **The next review**: a word with two misses, not counting translations, is due tomorrow, and so is
  one that takes eight tries in a part. The recap says that one needs more practice.
- **The award**: perfect is everything right. Great allows misses and skips in translations only.
  Words from outside the lesson and quick checks don't count.

A story question missed is asked again after the others.
