import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Vocab } from "../data/types.ts";
import type { Sentence } from "../sentences/types.ts";
import { meaningKey, openSentences, splitMeanings, withRenamed } from "./meaningsHad.ts";
import type { WordMeaning } from "./useWordMeanings.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
const wait: WordMeaning = { en: ["to wait"], hsk: 1, s: ["a"] };
const soOn: WordMeaning = { en: ["and so on"], hsk: 2, s: ["b"] };

describe("the meanings a learner has had", () => {
  it("leave out one of a higher level until the word came back for it", () => {
    expect(splitMeanings("等", [wait, soOn], 1, new Set())).toEqual({ open: [wait], locked: [soOn] });
    expect(splitMeanings("等", [wait, soOn], 1, new Set(["等|and so on"])).open).toEqual([wait, soOn]);
    // Taught together when the word itself is of that level.
    expect(splitMeanings("等", [wait, soOn], 2, new Set()).open).toEqual([wait, soOn]);
  });

  it("decide which sentences can come up", () => {
    const [a, b] = ["a", "b"].map((id) => ({ id }) as Sentence);
    const open = openSentences(new Map([["等", [a, b]]]), [["等", [soOn]]]);
    expect(open.get("等")).toEqual([a]);
  });

  it("are kept when the wording changes", () => {
    expect(withRenamed(["等|etc."], [["等|etc.", "and so on"]]).has("等|and so on")).toBe(true);
  });

  // Fails when a meaning is reworded, which would lock it again for those who had it. Then give the
  // old wording its new one in data/later-meanings.json, and add new meanings there with null.
  it("are all listed, each as it is called now", () => {
    const meanings: Record<string, WordMeaning[]> = read("word-meanings");
    const later: Record<string, string | null> = read("later-meanings");
    const level = new Map<string, number>();
    for (const v of read("vocab") as Vocab[])
      level.set(v.simplified, Math.min(level.get(v.simplified) ?? 9, v.hsk_level));
    const now = Object.entries(meanings).flatMap(([w, ms]) =>
      splitMeanings(w, ms, level.get(w) ?? 1, new Set()).locked.map((m) => meaningKey(w, m)),
    );
    expect(now.filter((k) => later[k] === undefined)).toEqual([]);
    const gone = Object.entries(later).filter(([k, to]) => {
      const [w] = k.split("|");
      return !(meanings[w] ?? []).some((m) => m.en[0] === (to ?? k.slice(w.length + 1)));
    });
    expect(gone).toEqual([]);
  });
});
