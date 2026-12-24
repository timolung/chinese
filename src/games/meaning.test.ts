import { describe, expect, it } from "vitest";
import vocabJson from "../../data/vocab.json";
import type { Vocab } from "../data/types.ts";
import { overlaps, shortMeaning, toMeaning } from "./meaning.ts";
import { MAX_LABEL, SHORT_MEANINGS } from "./shortMeanings.ts";

const vocab = vocabJson as unknown as Vocab[];

describe("answers in the games", () => {
  it("fit, for every word", () => {
    const long = vocab
      .map((v) => `${v.simplified}: ${shortMeaning(v.english, v.simplified)}`)
      .filter((s) => s.length > MAX_LABEL + s.indexOf(":") + 2);
    expect(long).toEqual([]); // too long? add it to shortMeanings.ts
  });

  it("say what the word means when the dictionary puts it in brackets", () => {
    const english = ["a modal particle indicating (that's all, only, nothing much)"];
    expect(shortMeaning(english, "罢了")).toBe("that's all");
    expect(shortMeaning(["(after a number) and a half"], "半")).toBe("and a half");
  });

  it("are written only for words that exist", () => {
    const words = new Set(vocab.map((v) => v.simplified));
    expect(Object.keys(SHORT_MEANINGS).filter((w) => !words.has(w))).toEqual([]);
  });

  it("aren't offered together when both would be right", () => {
    const of = (word: string) => toMeaning(vocab.find((v) => v.simplified === word)!.english, word);
    expect(overlaps(of("提速"), of("加速"))).toBe(true);
    expect(overlaps(of("件"), of("座"))).toBe(true); // both measure words
    expect(overlaps(of("惊慌失措"), of("恐慌"))).toBe(true); // "to panic" is only in the short answer
    expect(overlaps(of("罢了"), of("惊慌失措"))).toBe(false);
  });
});
