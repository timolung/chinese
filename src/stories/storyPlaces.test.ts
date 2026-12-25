import { describe, expect, it } from "vitest";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import type { Progress } from "../data/types.ts";
import { byLastRead, placesIn } from "./storyPlaces.ts";

const progress = (rows: Record<string, { data?: object; at?: string }>): Progress =>
  Object.fromEntries(
    Object.entries(rows).map(([id, { data, at }]) => [
      id,
      { ...normalizeProgressRow({ id }), data: data && JSON.stringify(data), updated_at: at },
    ]),
  );

describe("placesIn", () => {
  it("finds the stories with a saved part", () => {
    const places = placesIn(
      progress({
        "reading:long": { data: { part: 2, of: 5 }, at: "2026-12-01" },
        "reading:older": { data: { part: 1 }, at: "2026-11-01" },
        "story:long": {},
      }),
    );
    expect([...places.keys()]).toEqual(["long", "older"]);
    expect(places.get("long")).toEqual({ part: 2, of: 5, at: "2026-12-01" });
  });

  it("counts having turned back to the first part", () => {
    expect(placesIn(progress({ "reading:a": { data: { part: 0, of: 3 } } })).size).toBe(1);
  });

  it("leaves out stories with only looked-up words, or reset", () => {
    const lookups = { words: { 刚: 1 }, on: "Mon" };
    const rows = { "reading:a": { data: { lookups } }, "reading:b": { data: {} }, "reading:c": {} };
    expect(placesIn(progress(rows)).size).toBe(0);
  });
});

describe("byLastRead", () => {
  it("puts the latest first", () => {
    const places = placesIn(
      progress({
        "reading:a": { data: { part: 1 }, at: "2026-11-01T08:00:00Z" },
        "reading:b": { data: { part: 1 }, at: "2026-12-01T08:00:00Z" },
      }),
    );
    expect(byLastRead([{ id: "a" }, { id: "b" }], places).map((e) => e.id)).toEqual(["b", "a"]);
  });
});
