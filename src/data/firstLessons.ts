// The first lessons of a new learner, set by hand: the most common words (了, 是, 在)
// are not the ones to begin with. Used for the order of new words and lesson names.

// The feature tests load this in Node, which wants the type.
import lessons from "../../data/first-lessons.json" with { type: "json" };
import type { Vocab } from "./types.ts";

const places = new Map(lessons.flatMap((l) => l.words).map((word, i) => [word, i]));
const key = (words: string[]) => [...words].sort().join(" ");
const names = new Map(lessons.map((l) => [key(l.words), l.name]));

// Where a word comes in the first lessons; words that aren't in them come after.
export const firstLessonPlace = (v: Vocab): number => places.get(v.simplified) ?? places.size;

export const inFirstLessons = (v: Vocab): boolean => places.has(v.simplified);

// Only for exactly the five words of one of them.
export const firstLessonName = (words: string[]): string | undefined => names.get(key(words));

// 你好，好好, the stories that close the first lessons, when nothing is learned yet. Each
// has only words met by then, so for these a word met counts as readable.
export const isFirstStory = (id: string): boolean => id.startsWith("haohao-");
