// The words of one lesson, each opening its card, and what can be done with it: the summary of a
// finished one, or just its words. Works for a lesson not saved yet too, by the id it would have.

import { useNavigate } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { vocabById } from "../data/useVocab.ts";
import { AwardBadge } from "../lesson/AwardBadge.tsx";
import { wasJumped } from "../lesson/jump.ts";
import { wordIdsOf } from "../lesson/lessonRows.ts";
import { useLessons } from "../lesson/lessons.ts";
import { LessonUndo } from "../lesson/LessonUndo.tsx";
import { inProgress, useLessonRuns } from "../lesson/runStore.ts";
import { LESSON_PATH, useStartLesson } from "../lesson/useStartLesson.ts";
import { missLabel, WordResults } from "../lesson/WordResults.tsx";

// The test to pass for jumping to a lesson, or without one, the test that finds a level.
export const jumpPath = (id = "") => `/review/lessons/jump/${encodeURIComponent(id)}`;

const MAIN = "min-h-11 rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg";
const SIDE = "min-h-11 rounded-md border border-border bg-surface px-4 py-2 text-sm text-text";

export function LessonDetails({ id, title, before = 0, onReset }: {
  id: string;
  title: string;
  before?: number; // lessons that a jump to this one would pass over
  onReset?: () => void; // for a skipped one
}) {
  const navigate = useNavigate();
  const { runs, open, restart } = useLessonRuns();
  const start = useStartLesson();
  const lesson = useLessons().find((l) => l.id === id);
  const begun = inProgress(runs, id);
  const jumped = wasJumped(useProgress().data, id);
  const { completed = null, results, marked } = lesson ?? {};
  const words = wordIdsOf(id).filter((w) => vocabById().has(w));
  const total = results?.words.reduce((n, w) => n + w.misses, 0) ?? 0;
  const go = (how: (id: string) => void) => () => {
    how(id);
    navigate(LESSON_PATH);
  };
  const actions = (
    <>
      {before ? (
        <p className="text-sm text-text-muted">
          Jump here by passing a short test, where three misses end it, and {before === 1 ? "the lesson" : `the ${before} lessons`}{" "}
          before this one will count as done. Or do just this one now.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {before ? (
          <button type="button" onClick={() => navigate(jumpPath(id))} className={MAIN}>Jump to here</button>
        ) : null}
        <button type="button" onClick={lesson ? go(open) : () => start(words)} className={before ? SIDE : MAIN}>
          {begun ? "Continue lesson" : completed && !marked ? "Redo lesson" : before ? "Do just this lesson" : "Do this lesson"}
        </button>
        {begun && !completed ? (
          <button type="button" onClick={go(restart)} className={SIDE}>Start over</button>
        ) : null}
        {jumped && !begun ? (
          onReset ? <button type="button" onClick={onReset} className={SIDE}>Reset progress to here</button> : null
        ) : before ? null : <LessonUndo id={id} completed={completed} className={SIDE} />}
      </div>
    </>
  );
  const first = before > 0 || (jumped && !!onReset); // opened to go there, others to see the words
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
          <p className="mt-1 text-sm text-text-muted">
            {jumped
              ? "You skipped this lesson, so its words count as learned."
              : marked
              ? "Marked as complete. Its words count as known."
              : "This lesson was finished before misses were saved, so this shows each word's flashcard record instead. Redo it to get counts for the lesson."}
          </p>
        ) : null}
      </div>
      {first ? actions : null}
      <WordResults
        words={results?.words ?? words.map((w) => ({ id: w, misses: null, aside: false }))}
        vocabById={vocabById()}
      />
      {first ? null : actions}
    </div>
  );
}
