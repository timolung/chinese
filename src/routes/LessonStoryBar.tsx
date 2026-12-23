// Finishes a lesson from its closing story. Mounted app-wide; shows only on
// that story (and its summary) while the lesson is waiting for it.

import { useLocation, useNavigate } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { nextWord, type Run } from "../lesson/engine.ts";
import { finishLesson } from "../lesson/finishLesson.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import { LESSON_PATH } from "../lesson/useNewLesson.ts";
import { useStoriesRead } from "../stories/useStoriesRead.ts";

export function LessonStoryBar() {
  const { activeId, runs } = useLessonRuns();
  const { pathname } = useLocation();
  const saved = activeId ? runs[activeId] : undefined;
  if (!activeId || !saved?.storyId || nextWord(saved.run)) return null;
  const path = `/stories/${saved.storyId}`;
  if (pathname !== path && pathname !== `${path}/summary`) return null;
  return <Bar lessonId={activeId} storyId={saved.storyId} run={saved.run} />;
}

function Bar({
  lessonId,
  storyId,
  run,
}: {
  lessonId: string;
  storyId: string;
  run: Run;
}) {
  const navigate = useNavigate();
  const { has } = useStoriesRead();
  const { data: progress } = useProgress();
  // Also check the synced row: when the story was read on another device,
  // the reader page picks that up first and `has` here isn't told.
  const read = has(storyId) || !!progress[`story:${storyId}`]?.starred;
  const finish = () => {
    finishLesson(lessonId, run);
    navigate(LESSON_PATH);
  };
  return (
    <>
      <div aria-hidden className="h-28" />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur">
        <div
          className="mx-auto max-w-3xl px-4 pt-4"
          style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
        >
          {read ? (
            <button
              onClick={finish}
              className="w-full rounded-md border border-accent-border bg-accent-bg py-3 text-sm font-medium text-accent-fg"
            >
              Finish lesson
            </button>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-text-muted">
                Mark the story as read to finish your lesson.
              </p>
              <button
                onClick={finish}
                className="shrink-0 rounded-md border border-border bg-surface px-4 py-3 text-sm font-medium text-text transition-colors hover:border-accent-border hover:text-accent"
              >
                Skip story
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
