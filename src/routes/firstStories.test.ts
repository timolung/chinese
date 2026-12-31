// 你好，好好 (data/stories/haohao-…): one story for each of the set first lessons.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseCounts, scoreStory } from "../coverage/coverage.ts";
import { collapseRepeats } from "../data/duplicateWords.ts";
import { isFirstStory } from "../data/firstLessons.ts";
import type { Vocab } from "../data/types.ts";
import { pickStory, readableStories } from "../lesson/pickStory.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
const { vocab } = collapseRepeats(read("vocab") as Vocab[]);
const byWord = new Map(vocab.map((v) => [v.simplified, v]));
const lessons: { name: string; words: string[] }[] = read("first-lessons");
const index = read("stories.index");
const storyWords = read("story-words");
const chars = new Map(
  Object.entries(read("story-chars") as Record<string, string>).map(([id, s]) => [id, parseCounts(s)]),
);
const idOf = (i: number) => `haohao-hsk1-ch${String(i + 1).padStart(2, "0")}`;
const taught = (i: number) => new Set(lessons.slice(0, i + 1).flatMap((l) => [...l.words.join("")]));

it("have all five words of their lesson, and no character from a later one", () => {
  lessons.forEach(({ words }, i) => {
    const { title_zh, paragraphs_raw } = read(`stories/${idOf(i)}`);
    const text = title_zh + paragraphs_raw.join("");
    expect(words.filter((w) => !text.includes(w)), title_zh).toEqual([]);
    expect(text.match(/\p{Script=Han}/gu).filter((c: string) => !taught(i).has(c)), title_zh).toEqual([]);
  });
});

it("have English for every paragraph", () => {
  lessons.forEach((_, i) => {
    const english = read(`story-english/${idOf(i)}`);
    for (const p of read(`stories/${idOf(i)}`).paragraphs_raw) expect(english[p], p).toBeTruthy();
  });
});

it("close their own lesson, with nothing learned yet", () => {
  lessons.forEach(({ words }, i) => {
    const counts = storyWords[idOf(i)];
    expect(words.filter((w) => !counts[byWord.get(w)!.id]), idOf(i)).toEqual([]);
  });
  const picked = lessons.map(({ words }, i) => {
    const pctOf = (id: string) => scoreStory(chars.get(id)!, isFirstStory(id) ? taught(i) : new Set())?.pct ?? 0;
    const pool = readableStories(index, pctOf);
    return pickStory(words.map((w) => byWord.get(w)!), pool, storyWords)?.story.id;
  });
  expect(picked).toEqual(lessons.map((_, i) => idOf(i)));
});

it("don't come back in a later lesson with none of its words", () => {
  const later = vocab.filter((v) => v.hsk_level === 3).slice(0, 5);
  const book = index.filter((s: { id: string }) => isFirstStory(s.id));
  expect(book).toHaveLength(lessons.length);
  expect(pickStory(later, book, storyWords)).toBeNull();
});
