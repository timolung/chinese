// Part 1 already introduces each word with a flashcard. Parts 2 and 3 keep a
// short queue in the saved run, independent of each word's sentence stage.
import type { Rating } from "../review/sm2.ts";
import { MAX_TRIES, startNextPart, type Run } from "./engine.ts";
import { afterCard } from "./fire.ts";
import { REVIEW_PART } from "./parts.ts";
import { OUTCOME } from "./schedule.ts";

const SENTENCES = 5; // tries kept for them: a miss and the way back up

export function openNextPart(run: Run): Run {
  const next = startNextPart(run);
  if (next.part! >= REVIEW_PART) return next;
  const opening = next.words.map((w) => w.id);
  return { ...next, opening, firstPass: opening.length };
}

export function openingWord(run: Run) {
  return run.words.find((w) => w.id === run.opening?.[0]);
}

export function gradeOpening(run: Run, rating: Rating | null): Run {
  const w = openingWord(run);
  if (!w) return run;
  const opening = run.opening!.slice(1);
  const firstPass = Math.max(0, (run.firstPass ?? 0) - 1);
  if (!rating) return { ...run, opening, firstPass }; // word no longer in the dictionary
  const tries = (w.tries ?? 0) + 1;
  const missed = rating === "again";
  const extra = missed ? 2 : rating === "hard" ? 1 : 0;
  // Only the first pass assigns repeats. Leave room for sentence practice.
  const room = MAX_TRIES - tries - SENTENCES;
  if (run.firstPass)
    for (let i = 0; i < Math.min(extra, room); i++) opening.push(w.id);
  const next = {
    ...w,
    shown: w.shown + 1,
    tries,
    misses: w.misses + Number(missed),
    lapsed: w.lapsed || missed,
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
