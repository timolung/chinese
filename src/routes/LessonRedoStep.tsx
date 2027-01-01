// Something missed earlier in this part, asked again until it is right.

import type { ReactNode } from "react";
import { recordActivity } from "../data/activity.ts";
import { getProgress, updateProgress } from "../data/useProgress.ts";
import { answerSound } from "../feedback/answerSound.ts";
import { GrammarCheck } from "../grammar-question/GrammarCheck.tsx";
import { FlashStep } from "../lesson/FlashStep.tsx";
import { applyExtraRating, extraRating } from "../lesson/schedule.ts";
import { MixUpStep } from "../mix-ups/MixUpStep.tsx";
import { withAnswer } from "../past-words/store.ts";
import { waitsFor } from "../review/waits.ts";
import { MeaningCheck } from "../select-all/MeaningCheck.tsx";
import type { FullCtx } from "../sentence-practice/useBuildCtx.ts";
import type { Place } from "../settings/places.ts";
import { LessonCheckStep } from "./LessonCheckStep.tsx";
import type { LessonRedo } from "./lessonRedo.ts";
import { LessonSentenceStep } from "./LessonSentenceStep.tsx";

export function LessonRedoStep({
  item: { show },
  ctx,
  turn,
  header,
  onAnswer,
  onNext,
  onSkip,
  onCantListen,
}: {
  item: LessonRedo;
  ctx: FullCtx;
  turn: number;
  header: (place?: Place) => ReactNode;
  onAnswer: (right: boolean) => void; // stays on screen until onNext
  onNext: () => void;
  onSkip: () => void; // off the list, at once
  onCantListen: () => void;
}) {
  const label = (place?: Place) => (
    <>
      {header(place)}
      <p className="mb-2 text-sm text-text-muted">Once more, from earlier in this part</p>
    </>
  );
  const answered = (right: boolean) => {
    recordActivity("drill");
    answerSound(right);
    onAnswer(right);
  };

  if ("sentence" in show)
    return (
      <LessonSentenceStep
        ctx={ctx}
        build={() => show.sentence}
        turn={turn}
        header={label("sentences")}
        onAnswer={(outcome) => {
          recordActivity("sentence");
          onAnswer(outcome === "correct");
        }}
        onNext={onNext}
        onSkip={onSkip}
        onCantListen={onCantListen}
        onUnavailable={onSkip}
      />
    );
  if ("check" in show) return <LessonCheckStep item={show.check} header={label()} onAnswer={onAnswer} onNext={onNext} />;
  if ("pair" in show)
    return (
      <MixUpStep
        pair={show.pair}
        ctx={ctx}
        header={label()}
        again
        onAnswer={(right) => {
          recordActivity("drill");
          onAnswer(right);
        }}
        onNext={onNext}
      />
    );
  return (
    <div className="session-viewport flex flex-col pt-3">
      {label("card" in show ? "flashcards" : undefined)}
      {"card" in show ? (
        <FlashStep
          card={show.card}
          waits={waitsFor(getProgress(show.card.id), show.card.id, (r) => extraRating(getProgress(show.card.id), r))}
          onRate={(rating) => {
            const { id } = show.card;
            updateProgress(id, (prev) => withAnswer(prev, applyExtraRating(prev, id, rating), rating !== "again", { again: true }));
            recordActivity("card");
            onAnswer(rating !== "again");
            onNext();
          }}
        />
      ) : "back" in show ? (
        <MeaningCheck word={show.word} {...show.back} onAnswer={answered} onNext={onNext} />
      ) : (
        <GrammarCheck {...show.grammar} srcRef={ctx.corpus.srcRef} onAnswer={answered} onNext={onNext} />
      )}
    </div>
  );
}
