import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { onlyPart, rawParagraphs } from "./rawText.ts";
import type { Story } from "./types.ts";

const story = (paragraphs_raw: string[]) => ({ id: "s", title_zh: "s", paragraphs_raw }) as Story;

describe("onlyPart", () => {
  const long = story(Array.from({ length: 10 }, (_, i) => String(i).repeat(1000)));

  it("keeps the paragraphs of that part, and no others", () => {
    const parts = [0, 1, 2, 3].map((n) => rawParagraphs(onlyPart(long, n)));
    assert.deepEqual(parts.flat(), rawParagraphs(long));
    assert.ok(parts.every((p) => p.length > 0 && p.length < 10));
  });

  it("is the whole story when there is no such part", () => {
    assert.equal(onlyPart(long, 9), long);
  });
});
