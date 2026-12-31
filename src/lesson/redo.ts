// What was missed in a part and is asked again before it ends, until it is right: each wrong
// answer puts it at the back of the queue. Flashcards come back after the other flashcards, all
// else after the part's exercises. A lesson word's own sentences get more practice before that
// (engine.ts).

import type { ExerciseType } from "../sentence-practice/types.ts";
import type { CheckKind } from "./checks.ts";
import { cardsLeft, nextWord, type Run } from "./engine.ts";
import { afterQuestion } from "./fire.ts";

export type Redo =
  | { kind: "check"; id: string; check: CheckKind; meaning?: string; sentence?: string } // both: "What does 花 mean here?"
  | { kind: "back"; id: string; meaning: string; sentence: string }
  | { kind: "grammar"; sentence: string }
  | { kind: "card"; id: string }
  | { kind: "sentence"; id: string; sentence: string; type: ExerciseType; reply?: boolean }
  | { kind: "pair"; pair: string };

export const missed = (run: Run, redo: Redo): Run => ({ ...run, redo: [...(run.redo ?? []), redo] });

// Those whose turn it is, in order.
export function redoNow(run: Run): Redo[] {
  const all = run.redo ?? [];
  if (!all.length || cardsLeft(run)) return [];
  const cards = all.filter((r) => r.kind === "card");
  return nextWord(run) ? cards : [...cards, ...all.filter((r) => r.kind !== "card")];
}

// skipped: a translation the learner leaves out, or one that can't be shown any more.
export function redone(run: Run, redo: Redo, how: "right" | "wrong" | "skipped"): Run {
  const rest = run.redo?.filter((r) => r !== redo) ?? [];
  if (how === "skipped") return { ...run, redo: rest };
  const wrong = how === "wrong";
  const next = {
    ...run,
    fire: afterQuestion(run.fire, !wrong),
    redo: wrong ? [...rest, redo] : rest,
    redone: (run.redone ?? 0) + 1,
  };
  if (!wrong || redo.kind !== "sentence") return next;
  const translated = redo.type === "translate" || redo.type === "read";
  return {
    ...next,
    words: run.words.map((w) =>
      w.id === redo.id
        ? { ...w, misses: w.misses + 1, translateMisses: (w.translateMisses ?? 0) + Number(translated) }
        : w,
    ),
  };
}
