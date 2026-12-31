import { describe, expect, it } from "vitest";
import first from "../../data/first-lessons.json";
import raw from "../../data/vocab.json";
import { collapseRepeats } from "../data/duplicateWords.ts";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import type { Progress, Vocab } from "../data/types.ts";
import { buildQueue, learnOrder } from "../review/queries.ts";
import { pathLessons } from "./nextFive.ts";
import { lessonTheme } from "./themes.ts";

const { vocab } = collapseRepeats(raw as Vocab[]);
const byId = new Map(vocab.map((v) => [v.id, v]));
const byWord = new Map(vocab.map((v) => [v.simplified, v]));
const words = (ids: string[]) => ids.map((id) => byId.get(id)!.simplified);
const met = (list: string[]): Progress =>
  Object.fromEntries(list.map((w) => {
    const { id } = byWord.get(w)!;
    return [id, normalizeProgressRow({ id, status: "learning" })];
  }));
const listed = first.flatMap((l) => l.words);
const none = new Set<string>();

describe("the set first lessons", () => {
  it("have five HSK 1 words each, none twice", () => {
    for (const l of first) expect(l.words, l.name).toHaveLength(5);
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed.filter((w) => byWord.get(w)?.hsk_level !== 1)).toEqual([]);
  });

  it("are what a new learner gets, in order and by name", () => {
    const path = pathLessons(vocab, {}, none, first.length);
    expect(path.map(words)).toEqual(first.map((l) => l.words));
    expect(path.map((ids) => lessonTheme(ids, byId))).toEqual(first.map((l) => l.name));
  });

  it("are what Learn 5 new begins with", () => {
    expect(words(buildQueue(vocab, {}, { kind: "new", limit: 5 }))).toEqual(first[0].words);
  });

  it("move up when some words are already met, and then go by topic", () => {
    const [a, b] = first;
    const [lesson] = pathLessons(vocab, met(a.words.slice(0, 2)), none, 1);
    expect(words(lesson)).toEqual([...a.words.slice(2), ...b.words.slice(0, 2)]);
    expect(first.map((l) => l.name)).not.toContain(lessonTheme(lesson, byId));
  });

  it("change nothing after them", () => {
    const rest = learnOrder(vocab).slice(listed.length);
    const byFrequency = vocab
      .filter((v) => !listed.includes(v.simplified))
      .sort((x, y) => x.hsk_level - y.hsk_level || (x.freq_rank ?? Infinity) - (y.freq_rank ?? Infinity));
    expect(rest.map((v) => v.id)).toEqual(byFrequency.map((v) => v.id));
    const [next] = pathLessons(vocab, met(listed), none, 1);
    expect(next[0]).toBe(byFrequency[0].id);
  });
});
