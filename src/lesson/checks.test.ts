import { describe, expect, it } from "vitest";
import { addCheck, checksDue } from "./checks.ts";
import { grade, startNextPart, startRun, type Run } from "./engine.ts";

const all = () => true;
const right = (run: Run) => grade(run, { outcome: "correct" }, all);

describe("checksDue", () => {
  it("has one in each part: tone after fill-in, sound after building, meaning at the end", () => {
    let run = right(startRun(["a"])); // flashcard
    expect(checksDue(run)).toEqual([]);
    for (const kind of ["tone", "sound", "meaning"] as const) {
      run = right(run);
      expect(checksDue(run)).toEqual([{ id: "a", kind }]);
      const { turn, words } = run;
      run = addCheck(run, { id: "a", kind }, true);
      expect(checksDue(run)).toEqual([]);
      expect(run).toMatchObject({ turn, words });
      run = startNextPart(run);
      expect(checksDue(run)).toEqual([]);
    }
  });

  it("is not asked again when the word drops back", () => {
    let run = startNextPart(addCheck(right(right(startRun(["a"]))), { id: "a", kind: "tone" }, true));
    run = grade(run, { outcome: "miss" }, all);
    for (let i = 0; i < 3; i++) {
      run = right(run);
      expect(checksDue(run).map((c) => c.kind)).not.toContain("tone");
    }
  });

  it("is left out when its word only catches up in a later part", () => {
    const behind = startNextPart(right(startRun(["a"])));
    expect(checksDue(right(behind))).toEqual([]);
    expect(checksDue(right(right(behind)))).toEqual([{ id: "a", kind: "sound" }]);
  });

  it("leaves a lesson begun before there were checks alone", () => {
    const { checks: _, ...old } = right(right(startRun(["a"])));
    expect(checksDue(old)).toEqual([]);
  });
});
