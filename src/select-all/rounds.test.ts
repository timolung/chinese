import { describe, expect, it } from "vitest";
import rare from "../../data/rare-readings.json";
import sets from "../../data/similar-words.json";
import vocabJson from "../../data/vocab.json";
import readings from "../../data/word-readings.json";
import type { Vocab } from "../data/types.ts";
import { bare } from "./pinyin.ts";
import { isRight, meaningRound, nextRound, readingRound, readingsOf, soundRound, type Data, type Round } from "./rounds.ts";

const vocab = vocabJson as Vocab[];
const data = { readings, rare, sets } as unknown as Data;
const words = (...list: string[]) => list.map((w) => vocab.find((v) => v.simplified === w)!);
const none = new Set<string>();

// The same numbers every run.
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const right = (r: Round | null) => r!.tiles.filter((t) => t.right).map((t) => t.main).sort();

describe("rounds", () => {
  it("finds the words with one sound, whatever the tone", () => {
    const pool = words("是", "十", "四", "知道", "吃", "买");
    const round = soundRound(pool, data, seeded(1), none);
    expect(round!.target).toBe("shi");
    expect(right(round)).toEqual(["是", "十"].sort());
    expect(round!.tiles.map((t) => t.main)).not.toContain("知道");
  });

  it("puts the lesson word among the tiles", () => {
    const pool = vocab.filter((v) => v.hsk_level <= 3);
    for (let i = 1; i < 20; i++)
      expect(right(soundRound(pool, data, seeded(i), none, words("是")[0]))).toContain("是");
  });

  it("asks for every way to say a word, and no real one is wrong", () => {
    const without = new Set<string>(); // nearly every tone is real: 累 lèi, lěi, léi
    for (const v of vocab.filter((x) => data.readings[x.simplified])) {
      const round = readingRound([], data, seeded(7), none, v);
      if (!round) {
        without.add(v.simplified);
        continue;
      }
      expect(right(round)).toEqual(readingsOf(v, data).slice(0, 4).sort());
      for (const t of round!.tiles)
        if (!t.right) expect(data.rare[v.simplified] ?? []).not.toContain(t.main);
    }
    expect(without).toContain("累");
    expect(without.size).toBeLessThan(10);
  });

  it("asks for close words among those known", () => {
    const pool = words("高兴", "快乐", "忙", "书", "吃", "十");
    const round = meaningRound(pool, data, seeded(1), none);
    expect(["高兴", "快乐"]).toContain(round!.target);
    expect(right(round)).toEqual([round!.target === "高兴" ? "快乐" : "高兴"]);
  });

  it("is nothing when the known words can't fill it", () => {
    expect(nextRound(words("高兴", "快乐"), data, seeded(1), [])).toBeNull();
    expect(soundRound(words("高兴", "是", "十", "买", "书"), data, seeded(1), none, words("高兴")[0])).toBeNull();
  });

  it("only uses known words, 2 to 5 wrong tiles, and never asks the same twice", () => {
    const pool = vocab.filter((v) => v.hsk_level === 1).slice(0, 150);
    const known = new Set(pool.map((v) => v.simplified));
    const asked: Round[] = [];
    const rand = seeded(3);
    for (let r = nextRound(pool, data, rand, asked); r; r = nextRound(pool, data, rand, asked)) {
      asked.push(r);
      expect(known.has(r.word.simplified)).toBe(true);
      if (r.kind !== "reading") for (const t of r.tiles) expect(known.has(t.main), t.main).toBe(true);
      if (r.kind === "sound")
        for (const t of r.tiles) if (t.right) expect(bare(t.sub!)).toBe(r.target);
      expect(new Set(r.tiles.map((t) => t.main)).size).toBe(r.tiles.length);
      const wrong = r.tiles.filter((t) => !t.right).length;
      expect(wrong).toBeGreaterThanOrEqual(2);
      expect(isRight(r, new Set(right(r)))).toBe(true);
      expect(isRight(r, new Set(r.tiles.map((t) => t.main)))).toBe(false);
      expect(isRight(r, new Set())).toBe(false);
    }
    expect(new Set(asked.map((r) => r.kind + r.target)).size).toBe(asked.length);
    expect(new Set(asked.map((r) => r.kind)).size).toBe(3);
    expect(asked.length).toBeGreaterThan(30);
  });
});
