import { describe, expect, it } from "vitest";
import type { Progress, Vocab } from "../data/types.ts";
import { charactersOf } from "../data/knownCharacters.ts";
import { groupByReadiness, parseCounts, scoreStory, type Score } from "./coverage.ts";

const word = (id: string, simplified: string) => ({ id, simplified }) as Vocab;
const progress = {
  a: { status: "learned" },
  b: { status: "learning" },
  c: { status: "learned" },
} as unknown as Progress;

describe("charactersOf", () => {
  const vocab = [word("a", "花"), word("b", "猫"), word("c", "公园 T恤"), word("d", "狗")];
  it("takes characters from learned words only, ignoring other text", () => {
    expect([...charactersOf(vocab, progress, ["learned"])]).toEqual(["花", "公", "园", "恤"]);
  });
  it("can include words still being learned", () => {
    expect(charactersOf(vocab, progress, ["learned", "learning"]).has("猫")).toBe(true);
  });
});

describe("scoreStory", () => {
  it("unpacks counts, including rare characters outside the basic plane", () => {
    expect(parseCounts("的12一𠮷3")).toEqual({
      chars: ["的", "一", "𠮷"],
      counts: [12, 1, 3],
      total: 16,
    });
  });
  it("counts repeats", () => {
    expect(scoreStory(parseCounts("我95猫5"), new Set("我"))).toEqual({
      pct: 95,
      ratio: 0.95,
      unknown: 1,
    });
  });
  it("rounds down", () => {
    expect(scoreStory(parseCounts("我949猫51"), new Set("我"))?.pct).toBe(94);
  });
  it("has no score without text", () => {
    expect(scoreStory(parseCounts(""), new Set())).toBeNull();
  });
});

describe("groupByReadiness", () => {
  const scores: Record<string, number> = { all: 1, edge: 0.95, near: 0.949, low: 0.9, hard: 0.899 };
  const scoreOf = (id: string): Score | null =>
    id in scores
      ? { ratio: scores[id], pct: Math.floor(scores[id] * 100), unknown: 0 }
      : null;
  const ids = (names: string[]) =>
    groupByReadiness(names.map((id) => ({ id })), scoreOf).map((g) => [
      g.title,
      g.entries.map((e) => e.id),
    ]);
  it("groups at 95 and 90, nearest to 95 first when ready, and drops the rest", () => {
    expect(ids(["none", "all", "low", "near", "hard", "edge"])).toEqual([
      ["Ready", ["edge", "all"]],
      ["A stretch", ["near", "low"]],
    ]);
  });
  it("hides empty groups", () => {
    expect(ids(["low"])).toEqual([["A stretch", ["low"]]]);
    expect(ids(["hard"])).toEqual([]);
  });
});
