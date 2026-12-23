// Saved summary of a finished lesson, opened from the lessons list.

import { useMemo } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { AwardBadge } from "../lesson/AwardBadge.tsx";
import { useLessons } from "../lesson/lessons.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import { LESSON_PATH } from "../lesson/useNewLesson.ts";
import { missLabel, WordResults } from "../lesson/WordResults.tsx";
import { BackLink } from "../ui/BackLink.tsx";

export function LessonSummary() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const vocab = useVocab();
  const vocabById = useMemo(() => new Map(vocab.map((v) => [v.id, v])), [vocab]);
  const open = useLessonRuns((s) => s.open);
  const lesson = useLessons().find((l) => l.id === lessonId);
  if (!lesson?.completed)
    return <Navigate to="/review/lessons" replace />;
  const { results } = lesson;
  const total = results?.words.reduce((n, w) => n + w.misses, 0) ?? 0;
  return (
    <div className="space-y-6">
      <BackLink to="/review/lessons" label="Lessons" />
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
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
            This lesson was finished before misses were saved, so this
            shows each word's flashcard record instead. Redo it to get counts
            for the lesson.
          </p>
        ) : null}
      </div>
      <WordResults
        words={
          results?.words ??
          lesson.wordIds.map((id) => ({ id, misses: null, aside: false }))
        }
        vocabById={vocabById}
      />
      <button
        onClick={() => {
          open(lesson.id);
          navigate(LESSON_PATH);
        }}
        className="rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg"
      >
        Redo lesson
      </button>
    </div>
  );
}
