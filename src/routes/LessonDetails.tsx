// The words of one lesson, each opening its card, and what can be done with it: the summary of a
// finished one, or just its words. Works for a lesson not saved yet too, by the id it would have.

import { useNavigate } from "react-router-dom";
import { vocabById } from "../data/useVocab.ts";
import { AwardBadge } from "../lesson/AwardBadge.tsx";
import { wordIdsOf } from "../lesson/lessonRows.ts";
import { useLessons } from "../lesson/lessons.ts";
import { LessonUndo } from "../lesson/LessonUndo.tsx";
import { inProgress, useLessonRuns } from "../lesson/runStore.ts";
import { LESSON_PATH, useStartLesson } from "../lesson/useStartLesson.ts";
import { missLabel, WordResults } from "../lesson/WordResults.tsx";

const MAIN = "min-h-11 rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg";
const SIDE = "min-h-11 rounded-md border border-border bg-surface px-4 py-2 text-sm text-text";

export function LessonDetails({ id, title }: { id: string; title: string }) {
  const navigate = useNavigate();
  const { runs, open, restart } = useLessonRuns();
  const start = useStartLesson();
  const lesson = useLessons().find((l) => l.id === id);
  const begun = inProgress(runs, id);
  const { completed = null, results, marked } = lesson ?? {};
  const words = wordIdsOf(id).filter((w) => vocabById().has(w));
  const total = results?.words.reduce((n, w) => n + w.misses, 0) ?? 0;
  const go = (how: (id: string) => void) => () => {
    how(id);
    navigate(LESSON_PATH);
  };
  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between gap-3">
          <h1 className={title}>{completed ? "Lesson summary" : "Words in this lesson"}</h1>
          <AwardBadge award={results?.award} />
        </div>
        {completed ? (
          <p className="mt-2 text-sm text-text-muted">
            {new Date(completed).toLocaleDateString(undefined, { dateStyle: "medium" })}
            {results ? ` · ${results.exercises} exercises · ${missLabel(total)}` : ""}
          </p>
        ) : null}
        {completed && !results ? (
          <p className="mt-1 text-sm text-text-dim">
            {marked
              ? "Marked as complete. Its words count as known."
              : "This lesson was finished before misses were saved, so this shows each word's flashcard record instead. Redo it to get counts for the lesson."}
          </p>
        ) : null}
      </div>
      <WordResults
        words={results?.words ?? words.map((w) => ({ id: w, misses: null, aside: false }))}
        vocabById={vocabById()}
      />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={lesson ? go(open) : () => start(words)} className={MAIN}>
          {begun ? "Continue lesson" : completed && !marked ? "Redo lesson" : "Do this lesson"}
        </button>
        {begun && !completed ? (
          <button type="button" onClick={go(restart)} className={SIDE}>Start over</button>
        ) : null}
        <LessonUndo id={id} completed={completed} className={SIDE} />
      </div>
    </div>
  );
}
