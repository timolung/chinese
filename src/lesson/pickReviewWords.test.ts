import { describe, expect, it } from "vitest";
import type { Progress, ProgressRow, Vocab } from "../data/types.ts";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import { lessonIdFor, newLessonRow } from "./lessonRows.ts";
import { pickReviewWords } from "./pickReviewWords.ts";

const W = (id: string, section: string): Vocab => ({
  id,
  simplified: id,
  pinyin: "",
  english: [],
  hsk_level: 1,
  section,
});
const row = (id: string, ease: number, over: Partial<ProgressRow> = {}) =>
  normalizeProgressRow({ id, status: "learned", ease, review_count: 5, correct_count: 5, ...over });
const table = (...rows: ProgressRow[]): Progress =>
  Object.fromEntries(rows.map((r) => [r.id, r]));

const vocab = [
  W("f1", "food"), W("f2", "food"), W("f3", "food"),
  W("t1", "time"), W("t2", "time"), W("t3", "time"),
];

describe("pickReviewWords", () => {
  it("takes the weakest word, then the weakest from its section", () => {
    const p = table(
      row("f1", 2.5), row("f2", 1.9), row("f3", 2.1),
      row("t1", 2.5), row("t2", 1.3), row("t3", 2.4),
    );
    expect(pickReviewWords(vocab, p, 3)).toEqual(["t2", "t3", "t1"]);
  });

  it("puts the most missed first when ease is equal", () => {
    const p = table(
      row("f1", 2.3, { correct_count: 4 }),
      row("f2", 2.3, { correct_count: 1 }),
      row("f3", 2.3),
    );
    expect(pickReviewWords(vocab, p, 3)).toEqual(["f2", "f1", "f3"]);
  });

  it("leaves out words never seen", () => {
    const p = table(row("f1", 2.5), row("f2", 1.3, { status: "new" }));
    expect(pickReviewWords(vocab, p, 5)).toEqual(["f1"]);
    expect(pickReviewWords(vocab, {}, 5)).toEqual([]);
  });

  it("tops up a section that runs out with the next weakest words", () => {
    const p = table(row("f1", 1.3), row("t1", 2.4), row("t2", 2.0));
    expect(pickReviewWords(vocab, p, 3)).toEqual(["f1", "t2", "t1"]);
  });

  it("goes through every word before repeating one", () => {
    const p = table(...vocab.map((v, i) => row(v.id, 1.5 + i / 10)));
    const next = () => {
      const ids = pickReviewWords(vocab, p, 2);
      const lesson = newLessonRow(lessonIdFor(ids));
      p[lesson.id] = lesson;
      return ids;
    };
    const firstRound = [...next(), ...next(), ...next()];
    expect([...firstRound].sort()).toEqual(vocab.map((v) => v.id).sort());
    expect(next()).toEqual(["f1", "f2"]); // weakest again
  });
});
