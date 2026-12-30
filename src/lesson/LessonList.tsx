// Lesson history: words, dates, and what you can do with each lesson.

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ReviewStatus, Vocab } from "../data/types.ts";
import { useProgress } from "../data/useProgress.ts";
import { vocabById } from "../data/useVocab.ts";
import { AwardBadge } from "./AwardBadge.tsx";
import { partNumber, PARTS } from "./engine.ts";
import { wasJumped, wasTouched } from "./jump.ts";
import type { Lesson } from "./lessonRows.ts";
import { LessonWordPopup } from "./LessonWordPopup.tsx";
import { useLessons } from "./lessons.ts";
import { LessonUndo } from "./LessonUndo.tsx";
import { inProgress, useLessonRuns } from "./runStore.ts";
import { LESSON_PATH } from "./useNewLesson.ts";
import { missLabel } from "./WordResults.tsx";

const CHIP: Record<ReviewStatus, string> = {
  learned: "border-accent-border bg-accent-bg/60 text-accent-soft",
  learning: "border-highlight-border bg-highlight-bg text-highlight",
  new: "border-border text-text-muted",
};

function day(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
  });
}

export function LessonList() {
  const { data } = useProgress();
  // Without skipped ones and ones put back to be done, which could be hundreds.
  const lessons = useLessons().filter((l) => !wasJumped(data, l.id) && wasTouched(data, l));
  const [openWord, setOpenWord] = useState<Vocab>();
  if (lessons.length === 0)
    return (
      <p className="rounded-lg border border-border bg-surface p-5 text-sm text-text-muted">
        No lessons yet. Learning 5 new words saves one here, or start a new
        lesson above.
      </p>
    );
  return (
    <>
      <ul className="space-y-3">
        {lessons.map((l) => (
          <LessonRow
            key={l.id}
            lesson={l}
            vocabById={vocabById()}
            onWordTap={setOpenWord}
          />
        ))}
      </ul>
      <LessonWordPopup word={openWord} onClose={() => setOpenWord(undefined)} />
    </>
  );
}

function LessonRow({
  lesson,
  vocabById,
  onWordTap,
}: {
  lesson: Lesson;
  vocabById: Map<string, Vocab>;
  onWordTap: (word: Vocab | undefined) => void;
}) {
  const navigate = useNavigate();
  const { data: progress } = useProgress();
  const { runs, open, restart } = useLessonRuns();
  const going = inProgress(runs, lesson.id);
  const act = (fn: (id: string) => void) => () => {
    fn(lesson.id);
    navigate(LESSON_PATH);
  };
  const misses = new Map(lesson.results?.words.map((w) => [w.id, w.misses]));
  const total = [...misses.values()].reduce((a, b) => a + b, 0);
  const summary = `/review/lessons/summary/${encodeURIComponent(lesson.id)}`;
  const chips = (
    <ul className="flex flex-wrap gap-2">
      {lesson.wordIds.map((id) => (
        <li key={id}>
          <button
            type="button"
            onClick={() => onWordTap(vocabById.get(id))}
            className={`zh relative z-10 rounded-sm border px-2 py-0.5 text-lg ${CHIP[progress[id]?.status ?? "new"]}`}
          >
            {vocabById.get(id)?.simplified ?? "?"}
            {misses.get(id) ? (
              <span className="ml-1 text-xs text-[var(--warn)]">
                ×{misses.get(id)}
              </span>
            ) : null}
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <li className="relative space-y-3 rounded-lg border border-border bg-surface p-4">
      {chips}
      <div className="space-y-3">
        <p className="text-xs text-text-dim">
          Created {day(lesson.created)}
          {lesson.completed ? ` · Completed ${day(lesson.completed)}` : ""}
          {lesson.results ? ` · ${missLabel(total)}` : ""}
          {going ? ` · Part ${partNumber(runs[lesson.id].run)} of ${PARTS}` : ""}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {lesson.completed ? (
            <Link
              to={summary}
              data-tap="card"
              data-sound="open"
              // Stretched over the card, so tapping anywhere but a word or
              // another button opens the summary.
              className="rounded-md after:absolute after:inset-0 border border-border px-3 py-1.5 text-sm text-text-muted transition-colors hover:border-accent-border hover:text-accent"
            >
              Summary
            </Link>
          ) : null}
          {going && !lesson.completed ? (
            <button
              onClick={act(restart)}
              className="relative z-10 rounded-md border border-border px-3 py-1.5 text-sm text-text-muted transition-colors hover:border-accent-border hover:text-accent"
            >
              Start over
            </button>
          ) : null}
          <button
            onClick={act(open)}
            className="relative z-10 rounded-md border border-accent-border bg-accent-bg px-3 py-1.5 text-sm font-medium text-accent-fg"
          >
            {going ? "Continue" : lesson.completed ? "Redo" : "Start"}
          </button>
          <LessonUndo
            id={lesson.id}
            completed={lesson.completed}
            className="relative z-10 rounded-md border border-border px-3 py-1.5 text-sm text-text-muted transition-colors hover:border-accent-border hover:text-accent"
          />
          <span className="-my-2 ml-auto">
            <AwardBadge award={lesson.results?.award} />
          </span>
        </div>
      </div>
    </li>
  );
}
