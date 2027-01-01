# The five parts

One lesson, with a stop after each of the first three parts so it can be spread over days. The numbers are for
five words with nothing missed.

| Part | Flashcards | Exercise per word | Quick check per word |
|---|---|---|---|
| 1 Learn | 5 | Fill-in | Tones; or its readings or meanings, if it has several |
| 2 Build | | Build a sentence | Other words that sound the same |
| 3 Use | 5, English on the front | Translate | Words close in meaning |
| 4 Play | up to 10, of other words | A round of Timed, can be skipped | |
| 5 Story | 5, English on the front | A story and its questions, can't be skipped | |

- **Flashcards come first**, before the part's exercises or story. From part 3 on, Again adds two more looks and
  Hard one.
- **Part 2 has no cards of the lesson's words.** With the Chinese on the front they only repeated part 1, and the words are
  read in its sentences and in Review anyway. Later cards ask for more: recalling the Chinese.
- **The bar at the top is the part, not the lesson**: it starts empty and is full at the part's end. Something missed makes
  the part a step longer. Words mixed in and quick checks don't move it.
- **English on the front** in parts 3 and 5 (`isRecall` in `opening.ts`): the word is met and read first, then recalled.
  That is harder than reading it, so these cards never change when its flashcard is due. A miss does shorten its
  wait ([words.md](words.md)). Flipped, it names other words already met with the same main meaning and word type
  ("Also right: 一块儿", `src/review/sameMeaning.ts`), since those are right answers too. The setting "English on the front" is only for Review.
- **Fill-in**: every other one hides its English. A word not known at first sight gets **two**, on different
  sentences.
- **Build**: two words of a lesson build the reply to a question (`lessonReply.ts`), the others a sentence they hear
  (`lessonListen.ts`). Without a fitting one it is put in order from English. "Can't listen now" lasts for the part.
- **Translate**: every other one goes from Chinese to English. It can be skipped.
- **Quick checks** are left out for a word that can't fill one.
- **Wrong choices** in a fill-in are a word that looks like the answer, another lesson word and one that
  looks like that.

## Doing a part again

A part that is done can be redone by itself from its building in the town. It asks what the part always asks and
then stops. The words' reviews count like in any lesson, but the lesson keeps its place, date and results. Left
halfway, it can be carried on with until the app closes.

## Mixed in, per lesson

| What | At most | When |
|---|---|---|
| Flashcards of other words | 5 | Part 1, after every two of the lesson's |
| Sentences of other words | 8 | Parts 1 to 3, one to three exercises apart; only fill-ins in part 1 |
| A known word with a new meaning | 1 | Takes the place of a card in part 1 and a sentence in parts 2 and 3 |
| Grammar question | 1 | From part 2, in place of a sentence |
| Pairs mixed up before | 3 | In place of cards in part 4 |

The grammar question asks what a pattern means or which of three orders is right. Its sentences are picked
by hand for HSK 1 to 6 (`data/grammar-questions.json`), and all their words must be known.

The **first** question about a grammar point has a short explanation above it, with an example from another sentence
(`src/grammar-question/intro.ts`). After that, only the question. Asked again after a miss, it comes without.

## Part 4 and the story

The cards, and the words in Timed after the lesson's own, are the ones furthest past their wait ([words.md](words.md)).
The goal in Timed is half your best, from 10 to 30. Losing or skipping it changes nothing, and it sets no record, as its
words are picked for what you need. Games have the same chances for everyone.

The story is picked in this order:

1. Not one of the last 20 lessons' stories, unless there is no other (row `extras`).
2. Of those at least 95% readable, the one with the most of the lesson's words, if it has any.
3. Otherwise the same among all that are at least 90% readable.

Between equals: the closest level, then the largest share of words past their wait. One already opened from the lesson
stays. Without one the lesson ends there.
