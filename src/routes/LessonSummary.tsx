// The page of one lesson: the summary of a finished one, or just the words of one that is
// not, tappable either way. Works for words with no saved lesson too, by the id they
// would have.

import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { vocabById, wordId } from "../data/useVocab.ts";
import { AwardBadge } from "../lesson/AwardBadge.tsx";
import { wordIdsOf } from "../lesson/lessonRows.ts";
import { useLessons } from "../lesson/lessons.ts";
import { LessonUndo } from "../lesson/LessonUndo.tsx";
import { inProgress, useLessonRuns } from "../lesson/runStore.ts";
import { LESSON_PATH, useStartLesson } from "../lesson/useStartLesson.ts";
import { missLabel, WordResults } from "../lesson/WordResults.tsx";
import { BackLink } from "../ui/BackLink.tsx";

const TITLE = "font-display text-3xl font-medium tracking-tight sm:text-4xl";
const MAIN = "rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg";
const SIDE = "rounded-md border border-border bg-surface px-4 py-2 text-sm text-text";

function LessonWords({ lessonId }: { lessonId: string }) {
  const start = useStartLesson();
  const navigate = useNavigate();
  const { runs, open } = useLessonRuns();
  const begun = inProgress(runs, lessonId);
  const { data: progress } = useProgress();
  const words = wordIdsOf(lessonId).filter((id) => vocabById().has(id));
  // A building of words known before was never a lesson.
  const knew = !progress[lessonId] && words.every((id) => progress[wordId(id)]?.status === "learned");
  if (words.length === 0) return <Navigate to="/review/lessons" replace />;
  return (
    <div className="space-y-6">
      <BackLink to="/review/lessons" label="Lessons" />
      <h1 className={TITLE}>Words in this lesson</h1>
      <WordResults words={words.map((id) => ({ id, misses: null, aside: false }))} vocabById={vocabById()} />
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => {
            if (!begun) return start(words);
            open(lessonId);
            navigate(LESSON_PATH);
          }}
          className={MAIN}
        >
          {begun ? "Continue lesson" : "Do this lesson"}
        </button>
        {knew ? null : <LessonUndo id={lessonId} completed={null} className={SIDE} />}
      </div>
    </div>
  );
}

export function LessonSummary() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const { runs, open } = useLessonRuns();
  const lesson = useLessons().find((l) => l.id === lessonId);
  if (!lesson?.completed) return <LessonWords lessonId={lessonId ?? ""} />;
  const { results } = lesson;
  const total = results?.words.reduce((n, w) => n + w.misses, 0) ?? 0;
  return (
    <div className="space-y-6">
      <BackLink to="/review/lessons" label="Lessons" />
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className={TITLE}>
            Lesson summary
          </h1>
          <AwardBadge award={results?.award} />
        </div>
        <p className="mt-2 text-sm text-text-muted">
          {new Date(lesson.completed).toLocaleDateString(undefined, {
            dateStyle: "medium",
          })}
          {results ? ` · ${results.exercises} exercises · ${missLabel(total)}` : ""}
        </p>
        {!results ? (
          <p className="mt-1 text-sm text-text-dim">
            {lesson.marked
              ? "Marked as complete. Its words count as known."
              : "This lesson was finished before misses were saved, so this shows each word's flashcard record instead. Redo it to get counts for the lesson."}
          </p>
        ) : null}
      </div>
      <WordResults
        words={
          results?.words ??
          lesson.wordIds.map((id) => ({ id, misses: null, aside: false }))
        }
        vocabById={vocabById()}
      />
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => {
            open(lesson.id);
            navigate(LESSON_PATH);
          }}
          className={MAIN}
        >
          {inProgress(runs, lesson.id) ? "Continue lesson" : lesson.marked ? "Do this lesson" : "Redo lesson"}
        </button>
        <LessonUndo id={lesson.id} completed={lesson.completed} className={SIDE} />
      </div>
    </div>
  );
}
