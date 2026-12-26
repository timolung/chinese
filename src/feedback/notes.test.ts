// Run with: node --test --experimental-strip-types src/feedback/notes.test.ts

import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { rightNotes, WRONG_NOTES, type Note } from "./notes.ts";

const lowest = (notes: Note[]) => Math.min(...notes.map((n) => n.hz));
const highest = (notes: Note[]) => Math.max(...notes.map((n) => n.hz));
const ends = (notes: Note[]) => Math.max(...notes.map((n) => n.at + n.len));

describe("right and wrong sounds", () => {
  it("goes up with each of the first ten right in a row", () => {
    for (let n = 1; n < 10; n++) assert.ok(lowest(rightNotes(n)) > lowest(rightNotes(n - 1)));
  });
  it("stays at the top after that", () => {
    assert.deepEqual(rightNotes(10), rightNotes(17));
    assert.equal(lowest(rightNotes(19)), lowest(rightNotes(9)));
  });
  it("runs further on every fifth", () => {
    for (let n = 0; n < 30; n++)
      assert.equal(rightNotes(n).length > rightNotes(0).length, [5, 10, 15, 20, 25, 30].includes(n + 1), `${n + 1}`);
  });
  it("is lower when wrong than any right one", () => {
    assert.ok(highest(WRONG_NOTES) < lowest(rightNotes(0)));
  });
  it("is short, and on a fifth not much over a second", () => {
    for (const notes of [rightNotes(0), rightNotes(10), WRONG_NOTES]) assert.ok(ends(notes) < 0.6);
    assert.ok(ends(rightNotes(9)) < 1.1);
  });
});
