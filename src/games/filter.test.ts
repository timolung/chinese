import { describe, expect, it } from "vitest";
import type { Progress, Vocab } from "../data/types.ts";
import { NO_FILTER, wordsFor } from "./filter.ts";

const vocab = [
  { id: "known1", hsk_level: 1 },
  { id: "known2", hsk_level: 2 },
  { id: "learning1", hsk_level: 1 },
  { id: "starredNew", hsk_level: 1 },
  { id: "unseen", hsk_level: 1 },
] as Vocab[];
const progress = {
  known1: { status: "learned", starred: true },
  known2: { status: "learned" },
  learning1: { status: "learning" },
  starredNew: { status: "new", starred: true },
} as unknown as Progress;
const ids = (f: Partial<typeof NO_FILTER>) =>
  wordsFor({ ...NO_FILTER, ...f }, vocab, progress).map((v) => v.id);

describe("wordsFor", () => {
  it("defaults to everything studied", () => {
    expect(ids({})).toEqual(["known1", "known2", "learning1"]);
  });
  it("narrows by status, level and star together", () => {
    expect(ids({ statuses: ["learned"] })).toEqual(["known1", "known2"]);
    expect(ids({ statuses: ["learned", "learning"], levels: [1] })).toEqual(["known1", "learning1"]);
    expect(ids({ statuses: ["learned"], starred: true })).toEqual(["known1"]);
  });
  it("includes starred words not studied yet when only starred is on", () => {
    expect(ids({ starred: true })).toEqual(["known1", "starredNew"]);
  });
});
