// Runs the current lesson: exercises, then its story, then the recap.
// Connects src/lesson (what comes next) to sentence practice (the
// exercises). Each result is saved as soon as it is graded, so closing the
// app never loses one; the graded exercise stays up until Next.

import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { recordActivity } from "../data/activity.ts";
import {
  flushProgressNow,
  getProgress,
  updateProgress,
} from "../data/useProgress.ts";
import {
  grade,
  nextWord,
  skipStage,
  skipTranslate,
  STAGES,
  type Available,
  type Outcome,
  type Run,
} from "../lesson/engine.ts";
import { finishLesson } from "../lesson/finishLesson.ts";
import { FlashStep } from "../lesson/FlashStep.tsx";
import { LessonHeader } from "../lesson/LessonHeader.tsx";
import { LessonRecap } from "../lesson/LessonRecap.tsx";
import { useLessonRuns } from "../lesson/runStore.ts";
import { OUTCOME, scheduleRating } from "../lesson/schedule.ts";
import { StoryStep } from "../lesson/StoryStep.tsx";
import { applyRating, type Rating } from "../review/sm2.ts";
import { useBuildCtx } from "../sentence-practice/useBuildCtx.ts";
import { stopSentence } from "../sentences/playSentence.ts";
import { LessonSentenceStep, lessonItem } from "./LessonSentenceStep.tsx";

export function LessonSession() {
  const navigate = useNavigate();
  const { activeId, runs, finished, save } = useLessonRuns();
  const ctx = useBuildCtx();
  // The run as it was before the answer on screen, which is already saved.
  const [answered, setAnswered] = useState<Run | null>(null);

  if (!finished && !(activeId && runs[activeId]))
    return <Navigate to="/review/lessons" replace />;
  if (!ctx) return <p className="text-sm text-text-dim">Loading lesson…</p>;

  if (finished)
    return (
      <LessonRecap
        run={finished.run}
        vocabById={ctx.vocabById}
        onLessons={() => navigate("/review/lessons")}
      />
    );

  const lessonId = activeId!;
  const run = answered ?? runs[lessonId].run;
  const word = nextWord(run);
  const available: Available = (wordId, stage) =>
    stage === "flash" || lessonItem(ctx, wordId, stage, []) !== null;

  function commit(outcome: Outcome, from: { rating?: Rating; sentenceId?: string }) {
    // Ignore a second tap on an exercise that is already saved.
    if (!word || useLessonRuns.getState().runs[lessonId]?.run !== run) return;
    // Not word.id: an older lesson can hold the id of a repeated word.
    const id = ctx?.vocabById.get(word.id)?.id ?? word.id;
    const write = scheduleRating(word, getProgress(id), outcome, from.rating);
    if (write) updateProgress(id, (prev) => applyRating(prev, id, write));
    recordActivity(from.rating ? "card" : "sentence");
    const next = grade(
      run,
      { outcome, sentenceId: from.sentenceId, lapsed: write === "again" },
      available,
    );
    save(lessonId, { run: next });
    if (!nextWord(next)) void flushProgressNow();
  }

  const header = (
    <LessonHeader
      run={run}
      onExit={() => {
        stopSentence();
        void flushProgressNow();
        navigate("/review/lessons");
      }}
    />
  );

  if (!word)
    return (
      <>
        {header}
        <StoryStep
          words={run.words.flatMap((w) => ctx.vocabById.get(w.id) ?? [])}
          onRead={(storyId) => {
            save(lessonId, { storyId });
            navigate(`/stories/${storyId}`);
          }}
          onSkip={() => finishLesson(lessonId, run)}
        />
      </>
    );

  const stage = STAGES[word.stage];
  const key = `${lessonId}:${run.turn}:${word.id}:${stage}`;
  const card = ctx.vocabById.get(word.id);
  if (stage === "flash" && card)
    return (
      <div className="flex min-h-[70vh] flex-col">
        {header}
        <FlashStep
          key={key}
          card={card}
          onRate={(rating) => commit(OUTCOME[rating], { rating })}
        />
      </div>
    );
  return (
    <LessonSentenceStep
      key={key}
      ctx={ctx}
      wordId={word.id}
      stage={stage}
      used={word.used}
      turn={run.turn}
      header={header}
      onAnswer={(outcome, from) => {
        setAnswered(run);
        commit(outcome, from);
      }}
      onNext={() => setAnswered(null)}
      onSkip={() => {
        const next = skipTranslate(run);
        save(lessonId, { run: next });
        if (!nextWord(next)) void flushProgressNow();
      }}
      onUnavailable={() => save(lessonId, { run: skipStage(run, available) })}
    />
  );
}
