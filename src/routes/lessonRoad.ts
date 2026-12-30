// The lessons along the road, each with its own town. A view of progress: nothing about it is saved.

import type { Progress, Vocab } from "../data/types.ts";
import { wordId } from "../data/useVocab.ts";
import { partNumber } from "../lesson/engine.ts";
import { wasJumped } from "../lesson/jump.ts";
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
  skipped?: true; // finished only by a jump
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

// With every lesson to come: the one to do now, if none is under way, and the ones after it.
// now: where that one is, or -1 when nothing is left to do.
export function lessonRoad(vocab: Vocab[], progress: Progress, lessons: Lesson[], runs: Runs) {
  const begun = begunLessons(lessons, runs);
  const going = begun.findIndex((l) => l.id === latestInProgress(runs));
  const busy = new Set(begun.filter((l) => l.part).flatMap((l) => wordIdsOf(l.id)).map(wordId));
  const next = pathLessons(vocab, progress, busy, Infinity).map((words) => ({ id: lessonIdFor(words), words }));
  const road: RoadLesson[] = [
    ...begun.map((l) => (!l.part && wasJumped(progress, l.id) ? { ...l, skipped: true as const } : l)),
    ...next,
  ];
  return { road, now: going >= 0 ? going : next.length ? begun.length : begun.findIndex((l) => l.part) };
}

export type RoadLevel = { level: number; at: number; left: number; skipped: number };

// The levels with lessons to come or skipped ones: how many of each, and where on the road the
// first one is, to come if there are any.
export function roadLevels(road: RoadLesson[], byId: Map<string, Vocab>): RoadLevel[] {
  const levels = new Map<number, RoadLevel>();
  road.forEach((l, at) => {
    if (l.part || (l.lesson && !l.skipped)) return;
    const level = byId.get(l.words[0])!.hsk_level; // lessons go by their first word
    const found = levels.get(level) ?? { level, at, left: 0, skipped: 0 };
    levels.set(level, found);
    if (l.skipped) found.skipped++;
    else if (found.left++ === 0) found.at = at;
  });
  return [...levels.values()].sort((a, b) => a.level - b.level);
}

const hardest = (words: string[], levels: Map<string, Vocab>) =>
  Math.max(...words.map((id) => levels.get(wordId(id))?.hsk_level ?? 0));
const open = (l: RoadLesson) => !l.lesson;

// What a jump to a lesson to come passes over: the ones to come before it, and those under way
// that are no harder. Empty when there is nothing to jump over.
export function lessonsBefore(road: RoadLesson[], id: string, byId: Map<string, Vocab>): RoadLesson[] {
  const to = road.findIndex((l) => l.id === id);
  const target = road[to];
  if (!target || target.part || target.lesson) return [];
  const level = hardest(target.words, byId);
  return road.slice(0, to).filter((l) => open(l) && (!l.part || hardest(l.words, byId) <= level));
}

// What "Reset progress to here" puts back: a skipped lesson and the skipped ones after it.
export function skippedFrom(road: RoadLesson[], id: string): string[] {
  const from = road.findIndex((l) => l.id === id);
  return road[from]?.skipped ? road.slice(from).filter((l) => l.skipped).map((l) => l.id) : [];
}

// What starting at a level passes over: every lesson of the levels below.
export function lessonsBelow(level: number, vocab: Vocab[], progress: Progress, road: RoadLesson[], byId: Map<string, Vocab>): RoadLesson[] {
  const going = road.filter((l) => open(l) && l.part && hardest(l.words, byId) < level);
  const busy = new Set(road.filter((l) => l.part).flatMap((l) => l.words).map(wordId));
  const below = vocab.filter((v) => v.hsk_level < level);
  return [...going, ...pathLessons(below, progress, busy, Infinity).map((words) => ({ id: lessonIdFor(words), words }))];
}

export const partsDone = ({ part, lesson }: RoadLesson): number =>
  part ? part - 1 : lesson ? PART_NAMES.length : 0;
