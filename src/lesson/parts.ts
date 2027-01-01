// The five parts of a lesson, and moving over lessons begun when there were three.

import type { Run } from "./engine.ts";

export const PART_NAMES = ["Learn", "Build", "Use", "Play", "Story"];

// Indexes into them: the first three are exercises on the lesson's words.
export const USE_PART = 2;
export const REVIEW_PART = 3;
export const STORY_PART = 4;

// Then, part 2 had both building and translating, and the story came after it.
export function toFiveParts(run: Run): Run {
  if (run.plan) return run;
  const plan = { ...run, plan: 5 };
  if (run.words.every((w) => w.state !== "active"))
    return { ...plan, part: STORY_PART, opening: undefined, firstPass: undefined };
  if (!run.part) return plan;
  const building = run.words.some((w) => w.state === "active" && w.stage < 3);
  return { ...plan, part: building ? 1 : 2 };
}
