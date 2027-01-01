// What lessons did besides their own words, in one synced progress row: the meanings of
// a higher level the learner has had, the last grammar questions, the grammar points explained,
// and the last closing stories.

import { changeData, readData } from "./rowData.ts";
import type { Progress } from "./types.ts";

export const EXTRAS = "extras";
const LATELY = 40;
const LAST_STORIES = 20; // one per lesson
export type Extras = { meanings?: string[]; grammar?: string[]; points?: string[]; stories?: string[] };

export const askedGrammarIds = (progress: Progress): Set<string> =>
  new Set(readData<Extras>(progress[EXTRAS])?.grammar);

export const saveMeaning = (key: string): void =>
  changeData<Extras>(EXTRAS, (d) => ({ ...d, meanings: [...new Set([...(d?.meanings ?? []), key])] }));

export const saveGrammar = (sentence: string): void =>
  changeData<Extras>(EXTRAS, (d) => ({ ...d, grammar: [...(d?.grammar ?? []), sentence].slice(-LATELY) }));

export const explainedPoints = (progress: Progress): Set<string> =>
  new Set(readData<Extras>(progress[EXTRAS])?.points);

export const savePoint = (point: string): void =>
  changeData<Extras>(EXTRAS, (d) => ({ ...d, points: [...new Set([...(d?.points ?? []), point])] }));

export const lastStoryIds = (progress: Progress): string[] => readData<Extras>(progress[EXTRAS])?.stories ?? [];

export const saveStory = (id: string): void =>
  changeData<Extras>(EXTRAS, (d) => ({ ...d, stories: [...(d?.stories ?? []), id].slice(-LAST_STORIES) }));
