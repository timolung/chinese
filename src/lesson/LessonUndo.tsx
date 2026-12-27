// The way out of a lesson you don't want to do: take back a restart, or mark one never
// finished as complete, and take that back.

import type { Lesson } from "./lessonRows.ts";
import { canUnmark, markComplete, unmark } from "./markComplete.ts";
import { inProgress, useLessonRuns } from "./runStore.ts";

export function LessonUndo({ id, completed, className }: {
  id: string;
  completed: Lesson["completed"] | undefined;
  className: string;
}) {
  const { runs, drop } = useLessonRuns();
  const [label, act] =
    completed && inProgress(runs, id) ? (["Undo restart", drop] as const)
    : canUnmark(id) ? (["Undo", unmark] as const)
    : !completed ? (["Mark as complete", markComplete] as const)
    : [null, null];
  if (!label) return null;
  return (
    <button type="button" onClick={() => act(id)} className={className}>
      {label}
    </button>
  );
}
