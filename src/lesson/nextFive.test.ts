import { describe, expect, it } from "vitest";
import { collapseRepeats } from "../data/duplicateWords.ts";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import type { Progress, ProgressRow, Vocab } from "../data/types.ts";
import { buildQueue } from "../review/queries.ts";
import { pathLessons, yourWords } from "./nextFive.ts";

const word = (id: string, hsk_level: Vocab["hsk_level"], freq_rank: number): Vocab => ({
  id,
  simplified: id,
  pinyin: "",
  english: [],
  hsk_level,
  freq_rank,
});
// a1 … a12 at HSK 1 and b1 … b12 at HSK 2, most common first, listed backwards.
const twelve = Array.from({ length: 12 }, (_, i) => i + 1);
const vocab = [
  ...twelve.map((n) => word(`b${n}`, 2, n)),
  ...twelve.map((n) => word(`a${n}`, 1, n)),
].reverse();
const ids = (letter: string, ...ns: number[]) => ns.map((n) => letter + n);
const table = (...rows: Partial<ProgressRow>[]): Progress =>
  Object.fromEntries(rows.map((r) => [r.id, normalizeProgressRow(r)]));
const met = (...names: string[]) => names.map((id) => ({ id, status: "learning" as const }));
const starred = (...names: string[]) => names.map((id) => ({ id, starred: true }));
const none = new Set<string>();

describe("pathLessons", () => {
  it("goes by level, then most common first", () => {
    expect(pathLessons(vocab, {}, none, 1)).toEqual([ids("a", 1, 2, 3, 4, 5)]);
  });

  it("is what the flashcards pick when no lesson is in progress", () => {
    const p = table(...met("a2", "a5"), ...starred("b9"));
    expect(pathLessons(vocab, p, none, 1)[0]).toEqual(
      buildQueue(vocab, p, { kind: "new", limit: 5 }),
    );
  });

  it("passes over words met elsewhere and takes the ones after", () => {
    const p = table(...met("a3"));
    expect(pathLessons(vocab, p, none, 1)).toEqual([ids("a", 1, 2, 4, 5, 6)]);
  });

  it("looks several lessons ahead, no word twice, on into the next level", () => {
    expect(pathLessons(vocab, {}, none, 3)).toEqual([
      ids("a", 1, 2, 3, 4, 5),
      ids("a", 6, 7, 8, 9, 10),
      [...ids("a", 11, 12), ...ids("b", 1, 2, 3)],
    ]);
  });

  it("stays the same after a lesson on words far ahead", () => {
    const before = pathLessons(vocab, {}, none, 2);
    expect(pathLessons(vocab, table(...met(...ids("b", 8, 9, 10, 11, 12))), none, 2)).toEqual(before);
  });

  it("brings back a word marked as not known", () => {
    const p = table(...met(...ids("a", ...twelve)));
    p.a7 = normalizeProgressRow({ id: "a7", status: "new" });
    expect(pathLessons(vocab, p, none, 1)).toEqual([["a7", ...ids("b", 1, 2, 3, 4)]]);
  });

  it("leaves out words of a lesson in progress, met or not", () => {
    const busy = new Set(ids("a", 1, 2, 3, 4, 5));
    expect(pathLessons(vocab, table(...met("a1", "a2")), busy, 1)).toEqual([ids("a", 6, 7, 8, 9, 10)]);
  });

  it("ends with a shorter lesson, then nothing", () => {
    const p = table(...met(...ids("a", ...twelve), ...ids("b", 1, 2, 3, 4, 5, 6, 7, 8, 9)));
    expect(pathLessons(vocab, p, none, 4)).toEqual([ids("b", 10, 11, 12)]);
    expect(pathLessons(vocab, p, new Set(ids("b", 10, 11, 12)), 4)).toEqual([]);
  });

  it("has a word listed at two levels once", () => {
    const again = { ...word("c1", 2, 1), simplified: "a1" };
    const { vocab: once } = collapseRepeats([...vocab, again]);
    const all = pathLessons(once, {}, none, 99).flat();
    expect(all).toHaveLength(24);
    expect(all).not.toContain("c1");
  });
});

describe("yourWords", () => {
  it("has the starred words not met yet, in the order of the path", () => {
    const p = table(...starred("b9", "a4", "b2"), { id: "a1", starred: true, status: "learned" });
    expect(yourWords(vocab, p, none)).toEqual(["a4", "b2", "b9"]);
  });

  it("leaves out words of a lesson in progress", () => {
    expect(yourWords(vocab, table(...starred("b9", "a4")), new Set(["a4"]))).toEqual(["b9"]);
  });
});

it("fills up the last lesson of a level with words of the next, whatever their topics", () => {
  const word = (id: string, hsk_level: number, section?: string) => ({ id, simplified: id, hsk_level, section }) as Vocab;
  const words = [word("a1", 1, "food"), ...["b1", "b2", "b3", "b4", "b5"].map((id) => word(id, 2, "travel"))];
  expect(pathLessons(words, {}, none, 1)).toEqual([["a1", "b1", "b2", "b3", "b4"]]);
});

it("prefers the anchor's section, then related sections, then the rest of its level, then the next", () => {
  const tagged = ["clothing", "family", "home", "clothing", "clothing", "clothing", "clothing", "clothing"]
    .map((section, i) => ({ ...word(String(i), 1, i), section }));
  tagged.push({ ...word("higher", 2, 0), section: "clothing" });
  expect(pathLessons(tagged, {}, none, 3)).toEqual([
    ["0", "3", "4", "5", "6"], ["1", "2", "7", "higher"],
  ]);
  expect(pathLessons(tagged, {}, new Set(["3", "4"]), 1)[0]).toEqual(["0", "5", "6", "7", "2"]);
});
