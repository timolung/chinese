// Fill-in blanks: which tokens to blank, and how to grade the answers.

import type { ProgressRow, Vocab } from "../data/types.ts";
import type { Sentence } from "../sentences/types.ts";
import type { Grade, Rng } from "./types.ts";

const HAN = /\p{Script=Han}/u;
export const MIN_TOKENS_FOR_SECOND_BLANK = 6;
export const SECOND_BLANK_CHANCE = 0.5;

// Target's first occurrence, plus (sometimes) one other word the learner
// already knows that occurs exactly once in the sentence: in a lesson, the one that has waited longest.
export function chooseBlanks(args: {
  sentence: Sentence;
  target: string;
  progress: Record<string, ProgressRow>;
  vocabByHeadword: Map<string, Vocab>;
  rng: Rng;
  waiting?: (word: string) => number; // see BuildCtx
}): number[] {
  const { sentence, target, progress, vocabByHeadword, rng } = args;
  const tok = sentence.tok;
  const first = tok.indexOf(target);
  const han = tok.filter((t) => HAN.test(t));
  if (han.length < MIN_TOKENS_FOR_SECOND_BLANK || rng() >= SECOND_BLANK_CHANCE)
    return [first];
  const count = (w: string) => tok.filter((t) => t === w).length;
  const eligible = tok
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => {
      if (t === target || !HAN.test(t) || count(t) !== 1) return false;
      const v = vocabByHeadword.get(t);
      const st = v ? progress[v.id]?.status : undefined;
      return st === "learned" || st === "learning";
    });
  if (eligible.length === 0) return [first];
  const { waiting } = args;
  const most = waiting && Math.max(...eligible.map(({ t }) => waiting(t)));
  const best = waiting ? eligible.filter(({ t }) => waiting(t) === most) : eligible;
  const second = best[Math.floor(rng() * best.length)].i;
  return [first, second].sort((a, b) => a - b);
}

// correct: every blank right. close: target right, another blank wrong
// (so the target isn't penalised for a different word). wrong: target wrong.
export function gradeBlanks(
  answers: string[],
  filled: string[],
  target: string,
): Grade {
  const ok = answers.map((a, i) => filled[i] === a);
  if (ok.every(Boolean)) return "correct";
  const ti = answers.indexOf(target);
  return ok[ti] ? "close" : "wrong";
}
