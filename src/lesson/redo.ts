// What was missed and has no way back of its own: quick checks, the grammar question,
// words from outside the lesson and mixed-up pairs. Each is asked once more at the end of its part, and
// then left, right or not. (The lesson's own words come back by themselves, see engine.ts.)

import type { ExerciseType } from "../sentence-practice/types.ts";
import type { CheckKind } from "./checks.ts";
import type { Run } from "./engine.ts";
import { afterQuestion } from "./fire.ts";

export type Redo =
  | { kind: "check"; id: string; check: CheckKind; meaning?: string; sentence?: string } // both: "What does 花 mean here?"
  | { kind: "back"; id: string; meaning: string; sentence: string }
  | { kind: "grammar"; sentence: string }
  | { kind: "card"; id: string }
  | { kind: "sentence"; id: string; sentence: string; type: ExerciseType }
  | { kind: "pair"; pair: string };

export const missed = (run: Run, redo: Redo): Run => ({ ...run, redo: [...(run.redo ?? []), redo] });

export const redone = (run: Run, redo: Redo, right: boolean): Run => ({
  ...run,
  fire: afterQuestion(run.fire, right),
  redo: run.redo?.filter((r) => r !== redo),
  redone: (run.redone ?? 0) + 1,
});
