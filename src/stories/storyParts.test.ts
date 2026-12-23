// Run with: node --test --experimental-strip-types src/stories/storyParts.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toParts } from "./storyParts.ts";

const story = (count: number, length: number) =>
  Array.from({ length: count }, (_, i) => String(i % 10).repeat(length));

describe("toParts", () => {
  it("leaves ordinary stories whole", () => {
    const s = story(40, 100);
    assert.deepEqual(toParts(s), [s]);
    assert.deepEqual(toParts([]), [[]]);
  });

  it("cuts long ones into similar parts, keeping every paragraph in order", () => {
    const s = story(381, 97);
    const parts = toParts(s);
    assert.deepEqual(parts.flat(), s);
    assert.equal(parts.length, 15);
    for (const p of parts) {
      const n = p.join("").length;
      assert.ok(n > 2000 && n < 3000, String(n));
    }
  });

  it("has no empty parts around a huge paragraph", () => {
    const s = ["a".repeat(100), "b".repeat(9000), "c".repeat(100)];
    const parts = toParts(s);
    assert.deepEqual(parts.flat(), s);
    assert.ok(parts.every((p) => p.length > 0));
  });
});
