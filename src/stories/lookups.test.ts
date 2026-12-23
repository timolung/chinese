import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { addLookup, byTaps } from "./lookups.ts";

describe("addLookup", () => {
  it("counts taps, over several days while unread", () => {
    let s = addLookup(undefined, "刚", "Mon", false);
    s = addLookup(s, "刚", "Tue", false);
    s = addLookup(s, "打", "Wed", false);
    assert.deepEqual(s.words, { 刚: 2, 打: 1 });
  });

  it("keeps the list on the day the story was finished", () => {
    const done = { words: { 刚: 1 }, on: "Mon", done: true };
    assert.deepEqual(addLookup(done, "打", "Mon", true).words, { 刚: 1, 打: 1 });
  });

  it("starts again on a later day, marked unread or not", () => {
    const done = { words: { 刚: 1 }, on: "Mon", done: true };
    for (const isRead of [true, false]) {
      const s = addLookup(done, "打", "Tue", isRead);
      assert.deepEqual(s, { words: { 打: 1 }, on: "Tue" });
    }
  });

  it("starts again on every later re-read", () => {
    const reread = { words: { 打: 1 }, on: "Tue" };
    assert.deepEqual(addLookup(reread, "他", "Fri", true).words, { 他: 1 });
  });
});

it("lists the most looked up first, then as tapped", () => {
  assert.deepEqual(byTaps({ 一: 1, 二: 3, 三: 1 }), ["二", "一", "三"]);
});
