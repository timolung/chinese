// On the real sentences.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { seeded } from "../sentence-practice/rng.ts";
import { patternIn } from "../sentences/patterns.ts";
import type { Sentence } from "../sentences/types.ts";
import { introFor, PATTERN_POINTS, pointOf } from "./intro.ts";
import { grammarQuestion, type GrammarData } from "./pick.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
const FILES = ["sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted", "sentences-first", "sentences-more"];
const byId = new Map<string, Sentence>(FILES.flatMap((f) => read(f).sentences).map((s: Sentence) => [s.id, s]));
const data: GrammarData = read("grammar-questions");
const all = () => true;
const ask = (only: string) => grammarQuestion(data, byId, all, new Set(), seeded(1), only)!;

describe("the first question about a grammar point", () => {
  it("is explained for every pattern there is a question on", () => {
    const points = new Set(data.pattern.map((id) => pointOf(patternIn(byId.get(id)!)!)));
    expect([...points].filter((p) => !PATTERN_POINTS[p])).toEqual([]);
  });

  it("comes with an example of the same point, from another sentence", () => {
    for (const id of [...data.pattern.slice(0, 40), ...data.order.slice(0, 60).map((o) => o.s)]) {
      const question = ask(id);
      const intro = introFor(question, data, byId, all, new Set())!;
      expect(intro.text).toBeTruthy();
      expect(intro.example?.zh).not.toBe(question.sentence.zh);
      if (question.pattern && intro.example) expect(pointOf(patternIn(intro.example)!)).toBe(intro.point);
    }
  });

  it("takes an example with only known words if there is one", () => {
    const [a, b] = data.order.filter((o) => o.kind === "ba").slice(-2);
    const known = (s: Sentence) => s.id === a.s || s.id === b.s;
    expect(introFor(ask(a.s), data, byId, known, new Set())?.example?.id).toBe(b.s);
  });

  it("is the only one explained", () => {
    const question = ask(data.order[0].s);
    const { point } = introFor(question, data, byId, all, new Set())!;
    expect(introFor(question, data, byId, all, new Set([point]))).toBeNull();
  });
});
