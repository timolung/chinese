// How long a word of an earlier lesson can wait before it comes back in a later one. Each word has
// its own wait, in days: longer after a right answer, short again after a miss. It is apart from the
// flashcard schedule, which decides what is due today. Every number to tune is here or in order.ts.
// Why these: openspec/changes/space-past-words/design.md. Pure.

export type Past = {
  w: number; // the wait, in days
  r: string; // the last answers, oldest first: 1 right, 0 wrong
  t: number; // when it was last answered, ms
  s?: number; // when it was last read in a sentence or the lesson's game, ms
};

const DAY = 86_400_000;
const LONGEST = 180;
const AFTER_MISS = 3; // at most
const ANSWERS = 6;

const days = (from: number, to: number) => Math.max(0, to - from) / DAY;

export const asWait = (n: number): number => Math.min(LONGEST, Math.max(1, n));

// How much of the last answers was right, each newer one counting more. Ten misses and then five
// right is 95%.
export function share(answers: string): number {
  let right = 0;
  let all = 0;
  [...answers].forEach((a, i) => {
    all += i + 1;
    if (a === "1") right += i + 1;
  });
  return all ? right / all : 1;
}

// unsaved: how much was right so far, for a word with no answers saved yet.
export function afterAnswer(past: Past, right: boolean, now: number, unsaved = 1): Past {
  const r = (past.r + (right ? "1" : "0")).slice(-ANSWERS);
  const grows = 1.3 + 1.7 * (past.r ? share(r) : unsaved);
  const w = right ? Math.max(past.w, days(past.t, now) * grows) : Math.min(AFTER_MISS, past.w / 3);
  return { ...past, r, t: now, w: Math.round(asWait(w) * 100) / 100 };
}

// Days since the last answer, where those before the word was last read count half.
export function waited({ t, s = 0 }: Past, now: number): number {
  return s > t ? days(s, now) + days(t, s) / 2 : days(t, now);
}

// From 1 on, the wait is over.
export const timesOver = (past: Past, now: number): number => waited(past, now) / past.w;
