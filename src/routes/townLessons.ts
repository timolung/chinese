// Towns are a view of progress. A lesson's id and its word order never depend
// on which town it is in, or where its building stands.
import type { Progress, Vocab } from "../data/types.ts";
import { wordId } from "../data/useVocab.ts";
import { partNumber } from "../lesson/engine.ts";
import { wordIdsOf, type Lesson } from "../lesson/lessonRows.ts";
import { pathLessons } from "../lesson/nextFive.ts";
import type { SavedRun } from "../lesson/runStore.ts";
import { lessonTheme, themedLessons } from "../lesson/themes.ts";
import { learnOrder } from "../review/queries.ts";
import { PER_TOWN } from "../town/route.ts";

const DRAWN = [1, 2, 2, 3, 3]; // how far a building is, by part; finished is 4

export type TownLesson = {
  state: "knew" | "done" | "going" | "next" | "todo";
  words: string[];
  stage: number;
  part?: number; // of a lesson under way, from 1
  id?: string;
  lesson?: Lesson;
};

export function townLessons(vocab: Vocab[], progress: Progress, lessons: Lesson[], going: [string, SavedRun][]): TownLesson[] {
  const done = lessons
    .filter((l) => l.completed && !going.some(([id]) => id === l.id))
    .sort((a, b) => Date.parse(a.created) - Date.parse(b.created));
  const busy = new Set(going.flatMap(([id]) => wordIdsOf(id)).map(wordId));
  const taken = new Set([...done.flatMap((l) => l.wordIds).map(wordId), ...busy]);
  const known = learnOrder(vocab)
    .filter((v) => progress[v.id]?.status === "learned" && !taken.has(v.id));
  const all: TownLesson[] = themedLessons(known, Infinity).map((words) => ({ state: "knew", words, stage: 4 }));
  for (const lesson of done) all.push({ state: "done", words: lesson.wordIds, stage: 4, id: lesson.id, lesson });
  for (const [id, { run }] of [...going].sort((a, b) => b[1].at - a[1].at))
    all.push({ state: "going", words: wordIdsOf(id), stage: DRAWN[partNumber(run) - 1], part: partNumber(run), id });
  pathLessons(vocab, progress, busy, PER_TOWN).forEach((words, i) =>
    all.push({ state: i === 0 ? "next" : "todo", words, stage: 0 }),
  );
  return all;
}

export function townsOf(all: TownLesson[], byId: Map<string, Vocab>) {
  const groups = new Map<string, TownLesson[]>();
  for (const b of all) {
    const { town } = lessonTheme(b.words, byId);
    if (!groups.has(town)) groups.set(town, []);
    groups.get(town)!.push(b);
  }
  const towns: { theme: string; lessons: TownLesson[] }[] = [];
  for (const [theme, group] of groups)
    for (let i = 0; i < group.length; i += PER_TOWN)
      towns.push({ theme, lessons: group.slice(i, i + PER_TOWN) });
  return towns;
}
