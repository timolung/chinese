// The lessons along the road, each with its own town. A view of progress: nothing about it is saved.

import type { Progress, Vocab } from "../data/types.ts";
import { wordId } from "../data/useVocab.ts";
import { partNumber } from "../lesson/engine.ts";
import { lessonIdFor, wordIdsOf, type Lesson } from "../lesson/lessonRows.ts";
import { pathLessons } from "../lesson/nextFive.ts";
import { PART_NAMES } from "../lesson/parts.ts";
import { inProgress, latestInProgress, type SavedRun } from "../lesson/runStore.ts";

type Runs = Record<string, SavedRun>;

export type RoadLesson = {
  id: string;
  words: string[];
  part?: number; // the one to do, from 1, of a lesson under way
  lesson?: Lesson; // once finished, also while it is being redone
};

// Begun or finished, in the order they were created, so a lesson keeps its place when it is redone.
export function begunLessons(lessons: Lesson[], runs: Runs): RoadLesson[] {
  return lessons
    .filter((l) => l.completed || inProgress(runs, l.id))
    .sort((a, b) => (Date.parse(a.created) || 0) - (Date.parse(b.created) || 0) || (a.id < b.id ? -1 : 1))
    .map((l) => ({
      id: l.id,
      words: l.wordIds,
      ...(inProgress(runs, l.id) ? { part: partNumber(runs[l.id].run) } : {}),
      ...(l.completed ? { lesson: l } : {}),
    }));
}

// With the lessons to come: the one to do now, if none is under way, and one more.
// now: where that one is, or -1 when nothing is left to do.
export function lessonRoad(vocab: Vocab[], progress: Progress, lessons: Lesson[], runs: Runs) {
  const begun = begunLessons(lessons, runs);
  const going = begun.findIndex((l) => l.id === latestInProgress(runs));
  const busy = new Set(begun.filter((l) => l.part).flatMap((l) => wordIdsOf(l.id)).map(wordId));
  const next = pathLessons(vocab, progress, busy, going < 0 ? 2 : 1).map((words) => ({ id: lessonIdFor(words), words }));
  const road: RoadLesson[] = [...begun, ...next];
  return { road, now: going >= 0 ? going : next.length ? begun.length : -1 };
}

export const partsDone = ({ part, lesson }: RoadLesson): number =>
  part ? part - 1 : lesson ? PART_NAMES.length : 0;
