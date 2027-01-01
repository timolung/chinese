// The story part of a lesson. Connects src/lesson to src/coverage, which knows
// how much of each story the learner can read.

import { useCallback, type ComponentProps } from "react";
import { lastStoryIds } from "../data/extrasStore.ts";
import { getAllProgress, getProgress } from "../data/useProgress.ts";
import { isWaitOver } from "../past-words/order.ts";
import { useStoryCoverage } from "../coverage/useStoryCoverage.ts";
import { StoryStep } from "../lesson/StoryStep.tsx";

const isWaiting = (id: string) => isWaitOver(getProgress(id) ?? undefined);
const lately = () => lastStoryIds(getAllProgress());

export function LessonStoryStep(props: Omit<ComponentProps<typeof StoryStep>, "readability" | "isWaiting" | "lately">) {
  const { status, scoreOf, retry } = useStoryCoverage();
  const pctOf = useCallback((id: string) => scoreOf(id)?.pct ?? 0, [scoreOf]);
  return <StoryStep {...props} readability={{ status, pctOf, retry }} isWaiting={isWaiting} lately={lately} />;
}
