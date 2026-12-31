// Quick checks between a lesson's exercises, once per word each. They don't
// take a turn or move the word; only the fire counts them. One in each of
// the parts with exercises; a word that catches up in a later part goes without.
//   tone     part 1, after its fill-in: or its readings or its meaning in a sentence, if it has several
//   sound    part 2, after its sentence is built: other words said the same
//   meaning  part 3, once it is finished: other words similar in meaning
// Which of them a word can have is up to the caller (lessonCheck.ts).

import { STAGES, type Run, type WordRun } from "./engine.ts";
import { afterQuestion } from "./fire.ts";

export type CheckKind = "tone" | "sound" | "meaning";
export type Check = { id: string; kind: CheckKind };

const isPast = (w: WordRun, stage: (typeof STAGES)[number]) =>
  w.state === "done" || (w.state === "active" && w.stage > STAGES.indexOf(stage));

const READY: Record<CheckKind, (w: WordRun) => boolean> = {
  tone: (w) => isPast(w, "fill"),
  sound: (w) => isPast(w, "order"),
  meaning: (w) => isPast(w, "translate"),
};
const KINDS: CheckKind[] = ["tone", "sound", "meaning"]; // by part

// Those due now, the first to do first. None in a lesson begun before there were
// checks, or it would start with one for every word.
export function checksDue(run: Run): Check[] {
  const { checks } = run;
  if (!checks) return [];
  const kind = KINDS[run.part ?? 0];
  if (!kind) return [];
  return run.words
    .filter((w) => READY[kind](w) && !checks.some((c) => c.id === w.id && c.kind === kind))
    .map((w) => ({ id: w.id, kind }));
}

export const addCheck = (run: Run, check: Check, right: boolean): Run => ({
  ...run,
  fire: afterQuestion(run.fire, right),
  checks: [...(run.checks ?? []), check],
});
