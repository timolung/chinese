import { describe, expect, it } from "vitest";
import { addCheck, checksDue } from "./checks.ts";
import { grade, startRun, type Run } from "./engine.ts";

const all = () => true;
const right = (run: Run) => grade(run, { outcome: "correct" }, all);

describe("checksDue", () => {
  it("follows the word: tone after fill-in, sound after its sentence, meaning at the end", () => {
    let run = right(startRun(["a"])); // flashcard
    expect(checksDue(run)).toEqual([]);
    for (const kind of ["tone", "sound", "meaning"] as const) {
      run = right({ ...run, part: 1 });
      expect(checksDue(run)).toEqual([{ id: "a", kind }]);
      const { turn, words } = run;
      run = addCheck(run, { id: "a", kind });
      expect(checksDue(run)).toEqual([]);
      expect(run).toMatchObject({ turn, words });
    }
  });

  it("is not asked again when the word drops back", () => {
    let run = right(right(startRun(["a"])));
    run = addCheck(run, { id: "a", kind: "tone" });
    run = grade({ ...run, part: 1 }, { outcome: "miss" }, all);
    expect(checksDue(right(right({ ...run, part: 1 }))).map((c) => c.kind)).not.toContain("tone");
  });

  it("leaves a lesson begun before there were checks alone", () => {
    const { checks: _, ...old } = right(right(startRun(["a"])));
    expect(checksDue(old)).toEqual([]);
  });
});
