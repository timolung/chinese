// Which lesson every building stands for. Worked out from progress each time; nothing is
// saved yet, so words learned outside lessons can still move the buildings after them.

import type { Progress, Vocab } from "../data/types.ts";
import { partNumber } from "../lesson/engine.ts";
import type { Lesson } from "../lesson/lessonRows.ts";
import { wordIdsOf } from "../lesson/lessonRows.ts";
import { pathLessons } from "../lesson/nextFive.ts";
import type { SavedRun } from "../lesson/runStore.ts";
import { learnOrder } from "../review/queries.ts";

export type TownLesson = {
  state: "knew" | "done" | "going" | "next" | "todo";
  words: string[];
  stage: number; // 0 = empty plot, 4 = finished
  id?: string; // of its saved lesson
  lesson?: Lesson;
};

const FIVE = 5;
const TOWN = 10;

export function townLessons(vocab: Vocab[], progress: Progress, lessons: Lesson[], going: [string, SavedRun][]): TownLesson[] {
  const done = lessons
    .filter((l) => l.completed && !going.some(([id]) => id === l.id))
    .sort((a, b) => Date.parse(a.created) - Date.parse(b.created));
  const taken = new Set([...done.flatMap((l) => l.wordIds), ...going.flatMap(([id]) => wordIdsOf(id))]);
  const known = learnOrder(vocab)
    .filter((v) => progress[v.id]?.status === "learned" && !taken.has(v.id))
    .map((v) => v.id);
  const all: TownLesson[] = [];
  for (let i = 0; i + FIVE <= known.length; i += FIVE)
    all.push({ state: "knew", words: known.slice(i, i + FIVE), stage: 4 });
  for (const lesson of done) all.push({ state: "done", words: lesson.wordIds, stage: 4, id: lesson.id, lesson });
  for (const [id, { run }] of [...going].sort((a, b) => b[1].at - a[1].at))
    all.push({ state: "going", words: wordIdsOf(id), stage: partNumber(run), id });
  const free = TOWN - (all.length % TOWN);
  pathLessons(vocab, progress, taken, free).forEach((words, i) =>
    all.push({ state: i === 0 ? "next" : "todo", words, stage: 0 }),
  );
  return all;
}
