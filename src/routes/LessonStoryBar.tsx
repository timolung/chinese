// Finishes a lesson from its closing story. Mounted app-wide; shows only on
// that story, its summary and its questions while the lesson is waiting for it.
// Done, below the story, leads to the summary; from there the questions come next,
// if the story has any, and the lesson finishes.

import { useLocation, useNavigate } from "react-router-dom";
import { finishLesson } from "../lesson/finishLesson.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import { useLessonStory, type LessonStory } from "../lesson/useLessonStory.ts";
import { LESSON_PATH } from "../lesson/useNewLesson.ts";
import { LEAVE } from "../ui/leaveGuard.ts";
import { useStoriesRead } from "../stories/useStoriesRead.ts";
import { hasQuiz } from "../story-quiz/useStoryQuiz.ts";

const PRIMARY = "flex-1 rounded-md border border-accent-border bg-accent-bg py-3 text-sm font-medium text-accent-fg";
const SECONDARY =
  "rounded-md border border-border bg-surface px-4 py-3 text-sm font-medium text-text transition-colors hover:border-accent-border hover:text-accent";

export function LessonStoryBar() {
  const waiting = useLessonStory();
  const { pathname } = useLocation();
  const { runs } = useLessonRuns();
  const { has } = useStoriesRead();
  if (!waiting) return null;
  const { lessonId, storyId } = waiting;
  const path = `/stories/${storyId}`;
  const on = { [path]: "story", [`${path}/summary`]: "summary", [`${path}/questions`]: "questions" }[pathname];
  if (!on) return null;
  const { quiz } = runs[lessonId];
  const answered = quiz?.storyId === storyId && quiz.left.length === 0;
  // Of a long story a lesson asks for one part, and the questions are about all of it.
  const asks = has(storyId) && hasQuiz(storyId) && !answered;
  if (on === "questions" && asks) return null;
  return <Bar {...waiting} done={on !== "story" || has(storyId)} asks={asks} />;
}

function Bar({ lessonId, storyId, run, done, asks }: LessonStory & { done: boolean; asks: boolean }) {
  const navigate = useNavigate();
  const finish = () => {
    finishLesson(lessonId, run);
    navigate(LESSON_PATH, { state: LEAVE });
  };
  return (
    <>
      <div aria-hidden className="h-28" />
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur">
        <div className="pb-thumb mx-auto flex max-w-3xl items-center gap-3 px-4 pt-4">
          {asks ? (
            <>
              <button onClick={finish} className={"flex-1 " + SECONDARY}>
                Skip questions
              </button>
              <button
                onClick={() => navigate(`/stories/${storyId}/questions`, { state: LEAVE })}
                className={PRIMARY}
              >
                Answer questions
              </button>
            </>
          ) : done ? (
            <button onClick={finish} className={PRIMARY}>
              Finish lesson
            </button>
          ) : (
            <>
              <p className="flex-1 text-sm text-text-muted">
                Tap Done at the end to finish your lesson.
              </p>
              <button onClick={finish} className={"shrink-0 " + SECONDARY}>
                Skip story
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
