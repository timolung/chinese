// One quick check in a lesson (src/lesson/checks.ts): its tones, what it means in a
// sentence, or a Select all round about the word.

import { useLayoutEffect, type ReactNode } from "react";
import { recordActivity } from "../data/activity.ts";
import { answerSound } from "../feedback/answerSound.ts";
import { MeaningCheck } from "../select-all/MeaningCheck.tsx";
import { RoundView } from "../select-all/RoundView.tsx";
import { ToneCheck } from "../select-all/ToneCheck.tsx";
import type { LessonCheck } from "./lessonCheck.ts";

export function LessonCheckStep({
  item,
  header,
  onAnswer,
  onNext,
}: {
  item: LessonCheck;
  header: ReactNode;
  onAnswer: (right: boolean) => void;
  onNext: () => void;
}) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const answered = (right: boolean) => {
    recordActivity("drill");
    answerSound(right);
    onAnswer(right);
  };
  return (
    <div className="session-viewport flex flex-col pt-3">
      {header}
      {item.round ? (
        <RoundView round={item.round} onCheck={answered} onNext={onNext} />
      ) : item.meaning ? (
        <MeaningCheck word={item.word} {...item.meaning} onAnswer={answered} onNext={onNext} />
      ) : (
        <ToneCheck word={item.word} syllables={item.syllables} onAnswer={answered} onNext={onNext} />
      )}
    </div>
  );
}
