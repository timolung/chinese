// One part of a lesson done again, on its own: a run of its own under an id of its own, so
// the lesson keeps its place and its results. Kept on this device only (runStore.ts); the
// words' reviews are saved like always.

import type { Progress, Vocab } from "../data/types.ts";
import { PART_ENDS, STAGES, startRun, type Run, type Seen } from "./engine.ts";
import { wordIdsOf } from "./lessonRows.ts";
import { toNextPart } from "./partFour.ts";

const PREFIX = "replay:";

// part: from 0, here and below.
export const replayId = (lessonId: string, part: number): string => `${PREFIX}${part}:${lessonId}`;
export const isReplay = (id: string): boolean => id.startsWith(PREFIX);
// The lesson itself, of either kind of id.
export const lessonOf = (id: string): string => (isReplay(id) ? id.slice(id.indexOf(":", PREFIX.length) + 1) : id);

// The lesson as it is when that part begins.
export function replayRun(lessonId: string, part: number, seen: Seen | undefined, vocab: Vocab[], progress: Progress): Run {
  const run = startRun(wordIdsOf(lessonId), seen);
  if (part === 0) return run;
  const stage = PART_ENDS[part - 1] ?? STAGES.length;
  const state = stage < STAGES.length ? "active" : "done";
  return toNextPart({ ...run, part: part - 1, words: run.words.map((w) => ({ ...w, stage, state })) }, vocab, progress);
}
