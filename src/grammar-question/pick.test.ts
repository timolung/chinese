// On the real sentences.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { seeded } from "../sentence-practice/rng.ts";
import { patternIn } from "../sentences/patterns.ts";
import type { Sentence } from "../sentences/types.ts";
import { grammarQuestion, WHY, type GrammarData } from "./pick.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
const FILES = ["sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted", "sentences-first", "sentences-more"];
const byId = new Map<string, Sentence>(FILES.flatMap((f) => read(f).sentences).map((s: Sentence) => [s.id, s]));
const data: GrammarData = read("grammar-questions");
const all = () => true;

describe("the grammar question", () => {
  it("only lists sentences that still have the pattern or the same words", () => {
    expect(data.pattern.filter((id) => !byId.has(id) || !patternIn(byId.get(id)!))).toEqual([]);
    const letters = (text: string) => [...text].sort().join("");
    const off = data.order.filter(({ s, kind, wrong }) => {
      const right = byId.get(s)?.tok.join("") ?? "";
      return !(kind in WHY) || new Set([right, ...wrong]).size !== 3 || wrong.some((w) => letters(w) !== letters(right));
    });
    expect(off).toEqual([]);
  });

  it("has the right answer once among different ones", () => {
    const kinds = new Set<boolean>();
    const rand = seeded(1);
    for (let i = 0; i < 200; i++) {
      const q = grammarQuestion(data, byId, all, new Set(), rand)!;
      kinds.add(!!q.pattern);
      expect(q.choices.filter((c) => c === q.right)).toHaveLength(1);
      expect(new Set(q.choices).size).toBe(q.pattern ? 4 : 3);
    }
    expect(kinds.size).toBe(2);
  });

  it("asks only about known words, and not one asked lately", () => {
    const { s } = data.order[0];
    const only = (x: Sentence) => x.id === s;
    expect(grammarQuestion(data, byId, only, new Set(), seeded(1))?.sentence.id).toBe(s);
    expect(grammarQuestion(data, byId, only, new Set([s]), seeded(1))).toBeNull();
  });
});
