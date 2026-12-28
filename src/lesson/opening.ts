// Part one already introduces each word with a flashcard. Later parts keep a
// short queue in the saved run, independent of each word's sentence stage.
import type { Rating } from "../review/sm2.ts";
import { exercisesDone, MAX_EXERCISES, STAGES, type Available, type Run } from "./engine.ts";

export function openPart(run: Run): Run {
  const opening = run.words.filter((w) => w.shown < MAX_EXERCISES).map((w) => w.id);
  return { ...run, opening, firstPass: opening.length };
}

// Called on the transition, never when loading an old run already at the story.
export function beforeStory(run: Run): Run {
  return exercisesDone(run) ? openPart(run) : run;
}

export function openingWord(run: Run) {
  return run.words.find((w) => w.id === run.opening?.[0]);
}

export function gradeOpening(run: Run, rating: Rating | null, available: Available): Run {
  const w = openingWord(run);
  if (!w) return run;
  const opening = run.opening!.slice(1);
  const firstPass = Math.max(0, (run.firstPass ?? 0) - 1);
  if (!rating) return { ...run, opening, firstPass }; // word no longer in the dictionary
  const shown = w.shown + 1;
  const missed = rating === "again";
  const extra = missed ? 2 : rating === "hard" ? 1 : 0;
  // Only the first pass assigns repeats. Leave room for sentence practice.
  const room = MAX_EXERCISES - shown - (w.state === "active" ? 2 : 0);
  if (run.firstPass)
    for (let i = 0; i < Math.min(extra, room); i++) opening.push(w.id);
  // Easy can go straight to translation when it is available. A word
  // recovering from a miss must still earn its way back.
  const skipOrder = run.firstPass && rating === "easy" && !w.recoverTo && w.state === "active" &&
    STAGES[w.stage] === "order" && available(w.id, "translate");
  const next = {
    ...w,
    shown,
    stage: skipOrder ? w.stage + 1 : w.stage,
    misses: w.misses + Number(missed),
    lapsed: w.lapsed || missed,
    state: w.state === "active" && shown >= MAX_EXERCISES ? "aside" as const : w.state,
  };
  return { ...run, opening, firstPass, turn: run.turn + 1, words: run.words.map((word) => word === w ? next : word) };
}
