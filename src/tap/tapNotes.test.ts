// Run with: node --test --experimental-strip-types src/tap/tapNotes.test.ts

import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { WRONG_NOTES } from "../feedback/notes.ts";
import { TAP_NOTES } from "./tapNotes.ts";

const all = Object.values(TAP_NOTES);

describe("tap sounds", () => {
  it("are over in under 0.15 seconds", () => {
    for (const notes of all) assert.ok(Math.max(...notes.map((n) => n.at + n.len)) < 0.15);
  });
  it("are clearly quieter than the wrong sound", () => {
    const wrong = Math.max(...WRONG_NOTES.map((n) => n.gain));
    for (const notes of all) assert.ok(notes.reduce((sum, n) => sum + n.gain, 0) < wrong * 0.75);
  });
  it("end higher when something turns on than when it turns off", () => {
    assert.ok(TAP_NOTES.on[0].to! > TAP_NOTES.off[0].to!);
  });
});
