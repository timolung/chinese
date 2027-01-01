import { describe, expect, it } from "vitest";
import { normalizeProgressRow } from "./normalizeProgressRow.ts";
import { packRow, packRows, unpackRows } from "./packRow.ts";
import type { ProgressRow } from "./types.ts";

const T = "2026-12-31T19:37:00.123Z";
const full: Required<ProgressRow> = {
  id: "w", starred: true, status: "learned", ease: 2.35, interval_days: 45, reps: 8, due: T, last_reviewed: T,
  review_count: 12, correct_count: 11, updated_at: T, story_seen_count: 9, story_last_seen: T, cards_done: 80, sentences_done: 40,
  data: '{"past":{"w":1.5,"r":"101"}}',
};
// As plain JSON would bring it back.
const plain = (rows: object) => JSON.parse(JSON.stringify(rows));
const same = (row: ProgressRow) => {
  const rows = { [row.id]: row };
  expect(unpackRows(packRows(rows))).toStrictEqual(plain(rows));
};

// Every field with every kind of value it has had, and some it shouldn't.
const VALUES: Record<keyof ProgressRow, unknown[]> = {
  id: ["hsk3-1-001", "lesson:hsk3-1-001,hsk3-1-002", "day:2026-12-31", "story:老街 \"1\""],
  starred: [true, false, undefined, null, "true"],
  status: ["new", "learning", "learned", "erased", "", undefined, null, 1],
  ease: [2.5, 1.3, 0, -1, 2.3500000000000001, undefined, null, "2.5", NaN, Infinity],
  interval_days: [0, 1, 0.007, 36500, undefined],
  reps: [0, 100000, 1e21, undefined],
  due: [T, "", "2026-12-31", "2026-12-31T19:37:00Z", "2026-12-31T19:37:00.000+08:00", "Thu Dec 31 2026", "1", "2026", "0001-01-01T00:00:00.000Z", "+012026-01-01T00:00:00.000Z", "nonsense", 5, undefined, null],
  last_reviewed: [T, "", "1970-01-01T00:00:00.000Z", "1969-12-31T23:59:59.999Z", undefined],
  review_count: [0, 7, undefined],
  correct_count: [0, 300000, undefined],
  updated_at: [T, "", undefined],
  story_seen_count: [0, 3, undefined],
  story_last_seen: [T, "", undefined],
  cards_done: [0, 80, undefined],
  sentences_done: [0, 40, undefined],
  data: ["", "{}", '{"seen":{"w":["hsk3-0215"]}}', '{"name":"小明 é ǎ 🐼 \\"x\\" \\\\ \\n"}', "a\u2028b\ud800", "0", undefined, null, { a: 1 }],
};

describe("a packed row", () => {
  it("reads back the same, whatever value a field has", () => {
    for (const [field, values] of Object.entries(VALUES))
      for (const value of values) {
        same({ ...full, [field]: value } as ProgressRow);
        same({ ...normalizeProgressRow({ id: "w", due: T }), [field]: value } as ProgressRow);
      }
  });

  it("reads back the same without a field, and with one it doesn't know", () => {
    for (const field of Object.keys(full).filter((f) => f !== "id")) {
      const { [field as "data"]: _, ...rest } = full;
      same(rest as ProgressRow);
    }
    same({ ...full, later: 5 } as ProgressRow);
    expect(unpackRows(packRows({ other: full }))).toStrictEqual({ other: full }); // kept under another id
  });

  it("keeps nothing apart from zero", () => {
    const [none, zero] = [undefined, 0].map((n) => ({ ...full, story_seen_count: n, cards_done: n }));
    expect(unpackRows(packRows({ w: none })).w.cards_done).toBeUndefined();
    expect(unpackRows(packRows({ w: zero })).w.cards_done).toBe(0);
  });

  // What is on people's devices: a change here needs another name for the saved copy.
  it("has its fields in the same places as ever", () => {
    const t = Date.parse(T);
    expect(packRow("w", full)).toEqual([1, 2, 2.35, 45, 8, t, t, 12, 11, t, full.data, 9, t, 80, 40]);
  });

  it("takes less than half the room, in ASCII", () => {
    const rows = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`w${i}`, { ...full, id: `w${i}`, data: "" }]));
    expect(packRows(rows).length).toBeLessThan(JSON.stringify(rows).length / 2);
    expect(packRows({ w: { ...full, data: "爱好" } })).toMatch(/^[\x00-\x7f]*$/);
  });
});
