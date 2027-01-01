import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProgressRow } from "../data/types.ts";
import { applyRating, createInitial, markLearned, resetToNew } from "../review/sm2.ts";
import { pastOf, readRows, shareOf, withAnswer } from "./store.ts";

const DAY = 86_400_000;
const T = Date.UTC(2026, 11, 31);
const row = (over: Partial<ProgressRow> = {}): ProgressRow => ({
  ...createInitial("w"),
  status: "learned",
  interval_days: 45,
  due: new Date(T).toISOString(),
  last_reviewed: new Date(T).toISOString(),
  ...over,
});
const past = (w: number, over = {}) => JSON.stringify({ past: { w, r: "111", t: T, ...over } });

describe("where a word starts", () => {
  it("is its flashcard's wait, or a day while it is being learned", () => {
    expect(pastOf(row())).toEqual({ w: 45, r: "", t: T });
    expect(pastOf(row({ status: "learning", interval_days: 6 })).w).toBe(1);
    expect(pastOf(row({ interval_days: 400 })).w).toBe(180);
    expect(shareOf(row({ review_count: 4, correct_count: 3 }))).toBe(0.75);
  });

  it("is when it was jumped over, for a word never reviewed", () => {
    expect(pastOf(row({ interval_days: 181, last_reviewed: "", data: JSON.stringify({ jump: T - DAY }) }))).toEqual({ w: 180, r: "", t: T - DAY });
  });

  it("is a new day after its first answer", () => {
    const first = withAnswer(null, applyRating(null, "w", "good", new Date(T)), true, { now: T });
    expect(pastOf(first)).toEqual({ w: 1, r: "1", t: T });
  });
});

describe("saving an answer", () => {
  it("keeps what else is in the row's data, and its schedule", () => {
    const before = row({ data: JSON.stringify({ jump: 5, past: { w: 9, r: "1", t: T } }) });
    const after = withAnswer(before, before, false, { now: T + DAY });
    expect(JSON.parse(after.data!)).toEqual({ jump: 5, past: { w: 3, r: "10", t: T + DAY } });
    expect({ ...after, data: before.data }).toEqual(before);
  });

  it("only takes the time of one asked again", () => {
    const missed = withAnswer(row({ data: past(9) }), row({ data: past(9) }), false, { now: T + DAY });
    const later = applyRating(missed, "w", "good", new Date(T + DAY + 1000));
    expect(pastOf(withAnswer(missed, later, true, { again: true, now: T + DAY + 1000 }))).toEqual({ w: 3, r: "1110", t: T + DAY + 1000 });
  });

  it("starts from the flashcard again when that was rated since without saving it", () => {
    expect(pastOf(row({ data: past(9), interval_days: 20, last_reviewed: new Date(T + DAY).toISOString() }))).toEqual({ w: 20, r: "", t: T + DAY });
  });

  it("isn't put off by data that can't be read", () => {
    for (const data of ["{", "[]", '{"past":5}', '{"past":{"w":"x"}}']) expect(pastOf(row({ data })).w).toBe(45);
  });

  it("begins anew for a word marked as not known", () => {
    const fresh = resetToNew(row({ data: past(81, { r: "000000" }) }), "w");
    const learnt = withAnswer(fresh, applyRating(fresh, "w", "good", new Date(T + DAY)), true, { now: T + DAY });
    expect(pastOf(learnt)).toEqual({ w: 1, r: "1", t: T + DAY });
    expect(pastOf(markLearned(fresh, "w", new Date(T + DAY))).r).toBe("");
  });
});

describe("words read", () => {
  const read = (data: string, days: number) => readRows(new Map([["w", T + days * DAY]]), () => row({ data }));

  it("are saved from halfway through their wait", () => {
    expect(read(past(9), 4)).toEqual([]);
    expect(pastOf(read(past(9), 5)[0])).toMatchObject({ w: 9, t: T, s: T + 5 * DAY });
    expect(readRows(new Map([["w", T]]), () => undefined)).toEqual([]);
    expect(readRows(new Map([["w", T + 9 * DAY]]), () => row({ status: "new" }))).toEqual([]);
  });

  it("count by the later of a story and a sentence, until the next answer", () => {
    const at = (days: number) => new Date(T + days * DAY).toISOString();
    expect(pastOf(row({ data: past(9, { s: T + DAY }), story_last_seen: at(3) })).s).toBe(T + 3 * DAY);
    const answered = withAnswer(row({ data: past(9, { s: T + DAY }) }), row({ data: past(9) }), true, { now: T + 4 * DAY });
    expect(pastOf(answered).s).toBeUndefined();
  });
});

describe("with the saved progress", () => {
  let saves = 0;
  beforeEach(() => {
    vi.resetModules();
    const items = new Map<string, string>();
    saves = 0;
    vi.stubGlobal("window", { addEventListener() {}, setTimeout: () => 0, clearTimeout() {} }); // never syncs
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => void items.set(k, v),
      removeItem: (k: string) => void items.delete(k),
    });
  });

  it("answers and readings are one save each, however many words", async () => {
    const { updateProgress, getProgress, subscribeProgress } = await import("../data/useProgress.ts");
    const { saveAnswers } = await import("./store.ts");
    const { noteRead, saveReads } = await import("./reading.ts");
    const ids = Array.from({ length: 30 }, (_, i) => `w${i}`);
    const old = new Date(Date.now() - 60 * DAY).toISOString();
    for (const id of ids) updateProgress(id, () => row({ id, last_reviewed: old }));
    subscribeProgress(() => void saves++);

    saveAnswers([{ id: "w0", right: true }, { id: "w1", right: false }, { id: "nobody", right: true }]);
    expect(saves).toBe(1);
    expect(pastOf(getProgress("w1")!)).toMatchObject({ w: 3, r: "0" });
    expect(getProgress("w1")!.due).toBe(getProgress("w2")!.due);
    expect(getProgress("nobody")).toBeNull();

    noteRead(ids);
    noteRead(ids);
    expect(saves).toBe(1);
    saveReads();
    saveReads();
    expect(saves).toBe(2);
    expect(pastOf(getProgress("w5")!).s).toBeGreaterThan(Date.now() - 60_000);
    expect(pastOf(getProgress("w0")!).s).toBeUndefined(); // only just answered
  });
});
