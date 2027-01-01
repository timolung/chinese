import { describe, expect, it } from "vitest";
import type { Vocab } from "../data/types.ts";
import { chooseStory, partsIn, pickStory, readableStories, type StoryMeta } from "./pickStory.ts";

const W = (id: string, hsk_level: Vocab["hsk_level"] = 2, section = "food"): Vocab => ({
  id,
  simplified: id,
  pinyin: "",
  english: [],
  hsk_level,
  section,
});
const St = (id: string, over: Partial<StoryMeta> = {}): StoryMeta => ({
  id,
  title_zh: id,
  title_en: null,
  hsk_level: 2,
  section: "food",
  word_count: 100,
  ...over,
});
const words = ["a", "b", "c", "d", "e"].map((id) => W(id));
const pick = (stories: StoryMeta[], counts: Record<string, Record<string, number>>) =>
  pickStory(words, stories, counts);

describe("pickStory", () => {
  it("takes the story with the most lesson words and names them", () => {
    const got = pick([St("two", { hsk_level: 2 }), St("three", { hsk_level: 5 })], {
      two: { a: 9, b: 9 },
      three: { c: 1, a: 1, e: 1, other: 5 },
    });
    expect(got?.story.id).toBe("three");
    expect(got?.wordIds).toEqual(["a", "c", "e"]);
  });

  it("counts a word of a long story only if it is in most parts", () => {
    const long = St("long", { word_count: 13000 });
    expect(partsIn(long)).toBe(10);
    expect(partsIn(St("short", { word_count: 2000 }))).toBe(1);
    const counts = { long: { a: 12, b: 9, c: 1, d: 1 }, short: { a: 1, b: 1 } };
    expect(pick([long], counts)?.wordIds).toEqual(["a"]);
    expect(pick([long, St("short")], counts)?.story.id).toBe("short");
  });

  it("breaks ties by level, then uses, then length", () => {
    const one = { a: 1 };
    expect(
      pick([St("far", { hsk_level: 4 }), St("near")], { far: { a: 9 }, near: one })
        ?.story.id,
    ).toBe("near");
    expect(
      pick([St("once", { word_count: 10 }), St("often")], { once: one, often: { a: 3 } })
        ?.story.id,
    ).toBe("often");
    expect(
      pick([St("long"), St("short", { word_count: 50 })], { long: one, short: one })
        ?.story.id,
    ).toBe("short");
  });

  it("breaks a tie by the share of past words that should come back, before uses and length", () => {
    const waiting = (id: string) => id.startsWith("old");
    const counts = { some: { a: 9, old1: 1, x: 1 }, more: { a: 1, old2: 1, old3: 1 }, long: { a: 9, old1: 1, old2: 1, old3: 1, x: 1, y: 1, z: 1 } };
    const choose = (stories: StoryMeta[]) => pickStory(words, stories, counts, waiting)?.story.id;
    expect(choose([St("some"), St("more")])).toBe("more");
    expect(choose([St("long"), St("more")])).toBe("more");
    // The level and the lesson's own words come first.
    expect(choose([St("some"), St("more", { hsk_level: 4 })])).toBe("some");
    expect(pickStory(words, [St("two"), St("more")], { ...counts, two: { a: 1, b: 1 } }, waiting)?.story.id).toBe("two");
  });

  it("falls back to the words' section at the closest level", () => {
    const got = pick(
      [
        St("elsewhere", { section: "travel" }),
        St("harder", { hsk_level: 5 }),
        St("fits", { hsk_level: 3 }),
      ],
      { elsewhere: { x: 1 } },
    );
    expect(got?.story.id).toBe("fits");
    expect(got?.wordIds).toEqual([]);
  });

  it("does not depend on story order", () => {
    const stories = [St("s1"), St("s2"), St("s3")];
    const counts = { s1: { a: 1 }, s2: { b: 1 }, s3: { c: 1 } };
    expect(pick([...stories].reverse(), counts)).toEqual(pick(stories, counts));
  });
});

describe("readableStories", () => {
  const stories = [St("hard"), St("edge"), St("easy")];
  const at = (pct: Record<string, number>) =>
    readableStories(stories, (id) => pct[id] ?? 0).map((s) => s.id);

  it("keeps only stories at least 90% readable, whatever words they have", () => {
    expect(at({ hard: 89, edge: 90, easy: 100 })).toEqual(["edge", "easy"]);
  });

  it("leaves out a page that is only discussion questions", () => {
    const page = St("xiyouji-hsk3-ch19");
    expect(readableStories([page, ...stories], () => 100)).toEqual(stories);
  });

  it("keeps none when none is, so there is no story to pick", () => {
    expect(at({ hard: 20, edge: 89, easy: 60 })).toEqual([]);
    expect(pick([], {})).toBeNull();
  });
});

describe("chooseStory", () => {
  const stories = [St("best"), St("next"), St("plain")];
  const counts = { best: { a: 1, b: 1, c: 1 }, next: { a: 1 }, plain: { x: 1 } };
  const choose = (pct: Record<string, number>, lately: string[] = [], openedId?: string) =>
    chooseStory(words, stories, counts, { pctOf: (id) => pct[id] ?? 0, lately, openedId })?.story.id;
  const all = { best: 100, next: 100, plain: 100 };

  it("leaves out the stories of the last lessons", () => {
    expect(choose(all)).toBe("best");
    expect(choose(all, ["best"])).toBe("next");
    expect(choose(all, ["best", "next"])).toBe("plain");
  });

  it("repeats one if all of them were read lately", () => {
    expect(choose(all, ["best", "next", "plain"])).toBe("best");
  });

  it("prefers one at least 95% readable with fewer lesson words", () => {
    expect(choose({ best: 94, next: 95 })).toBe("next");
    expect(choose({ best: 95, next: 95 })).toBe("best");
  });

  it("takes a harder one if no easy one has a lesson word", () => {
    expect(choose({ best: 90, next: 92, plain: 100 })).toBe("best");
    expect(choose({ best: 89, next: 92, plain: 100 })).toBe("next");
    expect(choose({ plain: 100 })).toBe("plain");
  });

  it("stays with the one already opened, also if it was read lately or is harder", () => {
    expect(choose({ ...all, next: 90 }, ["next"], "next")).toBe("next");
    expect(choose({ ...all, next: 80 }, [], "next")).toBe("best");
  });

  it("offers none when none is readable", () => {
    expect(choose({ best: 89 })).toBeUndefined();
  });
});
