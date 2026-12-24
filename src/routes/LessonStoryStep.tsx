// The story part of a lesson. Connects src/lesson to src/coverage, which knows
// how much of each story the learner can read.

import { useCallback, type ComponentProps } from "react";
import { useStoryCoverage } from "../coverage/useStoryCoverage.ts";
import { StoryStep } from "../lesson/StoryStep.tsx";

export function LessonStoryStep(props: Omit<ComponentProps<typeof StoryStep>, "readability">) {
  const { status, scoreOf, retry } = useStoryCoverage();
  const pctOf = useCallback((id: string) => scoreOf(id)?.pct ?? 0, [scoreOf]);
  return <StoryStep {...props} readability={{ status, pctOf, retry }} />;
}
