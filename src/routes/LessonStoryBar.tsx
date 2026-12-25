// Finishes a lesson from its closing story. Mounted app-wide; shows only on
// that story (and its summary) while the lesson is waiting for it. Done, below
// the story, leads to the summary; the lesson finishes from there.

import { useLocation, useNavigate } from "react-router-dom";
import { finishLesson } from "../lesson/finishLesson.ts";
import { useLessonStory, type LessonStory } from "../lesson/useLessonStory.ts";
import { LESSON_PATH } from "../lesson/useNewLesson.ts";
import { LEAVE } from "../ui/leaveGuard.ts";
import { useStoriesRead } from "../stories/useStoriesRead.ts";

export function LessonStoryBar() {
  const waiting = useLessonStory();
  const { pathname } = useLocation();
  if (!waiting) return null;
  const path = `/stories/${waiting.storyId}`;
  const onSummary = pathname === `${path}/summary`;
  if (pathname !== path && !onSummary) return null;
  return <Bar {...waiting} onSummary={onSummary} />;
}

function Bar({
  lessonId,
  storyId,
  run,
  onSummary,
}: LessonStory & { onSummary: boolean }) {
  const navigate = useNavigate();
  const { has } = useStoriesRead();
  const done = onSummary || has(storyId);
  const finish = () => {
    finishLesson(lessonId, run);
    navigate(LESSON_PATH, { state: LEAVE });
  };
  return (
    <>
      <div aria-hidden className="h-28" />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur">
        <div
          className="mx-auto max-w-3xl px-4 pt-4"
          style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom))" }}
        >
          {done ? (
            <button
              onClick={finish}
              className="w-full rounded-md border border-accent-border bg-accent-bg py-3 text-sm font-medium text-accent-fg"
            >
              Finish lesson
            </button>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-text-muted">
                Tap Done at the end to finish your lesson.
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
