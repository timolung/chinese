# How lessons work

The rules for lessons and why they are so. Read the file for what you are changing, and update it in
the same commit. How the code is laid out is in [ARCHITECTURE.md](../../ARCHITECTURE.md).

| File | What it answers |
|---|---|
| [words.md](words.md) | Which words a lesson teaches, in what order, and when a word comes back |
| [structure.md](structure.md) | The five parts, what each asks, and how many of each |
| [sentences.md](sentences.md) | Which sentence is picked: difficulty, meanings, recordings |
| [misses.md](misses.md) | What happens after a wrong answer, and the caps |

## Principles

- **Reading is the goal.** Half the exercises start from the Chinese.
- **Everything missed is asked until it is right**, unless [misses.md](misses.md) says otherwise.
- **One meaning at a time.** A lesson only uses the meaning it teaches and the ones already had.
- **Only words the learner knows or is learning** are used as choices.
- **Lessons don't get longer.** A new kind of exercise takes the place of an old one, unless it clearly
  helps memory.
- **Easy at first.** The first lessons use almost only words met so far.
- **Sentences come from real sources** where there is one; write one only for a gap.

## Tests that guard this

- `src/routes/lessonWhole.test.ts` plays parts 1 to 3 of whole lessons on the real words, with learners who miss
  nothing, a quarter, half, or everything once. Every word must end up right in each exercise.
- `src/routes/lessonsOverTime.test.ts` plays a lesson a day: words are new once, then due within days.
- `src/routes/pastWordsTenADay.test.ts` and `pastWordsOneADay.test.ts` check that words of earlier lessons come back in time.
- The first two use `lessonPlayer.fixture.ts`, which follows the order of `LessonSession.tsx`. Change them together.
- `e2e/learn.spec.ts` does lessons in the browser: a full one, a missed fill-in, translations and story questions.
