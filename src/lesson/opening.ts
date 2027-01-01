// Part 1 introduces each word with a flashcard. Parts 3 and 5 open with one of each with the English
// on the front, a short queue in the saved run, independent of each word's sentence stage. Part 2 goes
// straight to its sentences; one begun when it had cards, the Chinese on the front, still finishes them.
import type { Rating } from "../review/sm2.ts";
import { startNextPart, type Run } from "./engine.ts";
import { afterCard } from "./fire.ts";
import { STORY_PART, USE_PART } from "./parts.ts";
import { OUTCOME } from "./schedule.ts";

export function openNextPart(run: Run): Run {
  const next = startNextPart(run);
  if (next.part !== USE_PART && next.part !== STORY_PART) return { ...next, opening: undefined, firstPass: undefined };
  const opening = next.words.map((w) => w.id);
  return { ...next, opening, firstPass: opening.length };
}

export function openingWord(run: Run) {
  return run.words.find((w) => w.id === run.opening?.[0]);
}

// The card to do now has the English on the front. Recalling the Chinese is harder than reading it,
// so these leave the word's flashcard schedule alone.
export const isRecall = (run: Run): boolean => !!openingWord(run) && run.part! >= USE_PART;

export function gradeOpening(run: Run, rating: Rating | null): Run {
  const w = openingWord(run);
  if (!w) return run;
  const opening = run.opening!.slice(1);
  const firstPass = Math.max(0, (run.firstPass ?? 0) - 1);
  if (!rating) return { ...run, opening, firstPass }; // word no longer in the dictionary
  const tries = (w.tries ?? 0) + 1;
  const missed = rating === "again";
  const extra = missed ? 2 : rating === "hard" ? 1 : 0;
  // The first pass assigns repeats; after that, only until the last one is known.
  if (run.firstPass) for (let i = 0; i < extra; i++) opening.push(w.id);
  else if (missed && !opening.includes(w.id)) opening.push(w.id);
  const next = {
    ...w,
    shown: w.shown + 1,
    tries,
    misses: w.misses + Number(missed),
    lapsed: w.lapsed || (missed && !isRecall(run)),
  };
  return {
    ...run,
    fire: afterCard(run.fire, OUTCOME[rating]),
    opening,
    firstPass,
    turn: run.turn + 1,
    words: run.words.map((word) => (word === w ? next : word)),
  };
}
