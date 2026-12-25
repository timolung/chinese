import { describe, expect, it } from "vitest";
import type { RankedSentence } from "../sentences/rank.ts";
import { easiest, withinLimit } from "./preferRecorded.ts";

const r = (id: string, unknown: number): RankedSentence => ({
  sentence: { id, zh: "", py: "", en: "", lvl: 1, tok: [], g: [] },
  unknown,
});
const ids = (list: RankedSentence[]) => list.map((x) => x.sentence.id);

describe("easiest", () => {
  it("takes a recording over an equally easy sentence", () => {
    expect(ids(easiest([r("tat-1", 0), r("a", 0)], 3))).toEqual(["a"]);
  });

  it("allows a recording one more unfamiliar word, not two", () => {
    expect(ids(easiest([r("tat-1", 0), r("a", 1), r("b", 2)], 3))).toEqual(["a"]);
    expect(ids(easiest([r("tat-1", 0), r("tat-2", 0), r("b", 2)], 3))).toEqual(["tat-1", "tat-2"]);
  });

  it("never goes over the limit for one", () => {
    expect(ids(easiest([r("tat-1", 3), r("a", 4)], 3))).toEqual(["tat-1"]);
  });

  it("takes the easiest recording there is", () => {
    expect(ids(easiest([r("a", 0), r("tat-1", 0), r("b", 1)], Infinity))).toEqual(["a"]);
  });
});

describe("withinLimit", () => {
  it("uses only recordings once there are three", () => {
    const three = [r("a", 0), r("tat-1", 0), r("b", 1), r("c", 1), r("d", 2)];
    expect(ids(withinLimit(three, 1))).toEqual(["a", "b", "c"]);
  });

  it("mixes both with fewer, so the same one doesn't keep coming up", () => {
    expect(ids(withinLimit([r("a", 0), r("tat-1", 0), r("b", 2)], 1))).toEqual(["a", "tat-1"]);
  });
});
