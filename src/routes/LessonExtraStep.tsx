// Shows it, and saves in the lesson that it was done.

import { useLayoutEffect, type ReactNode } from "react";
import { recordActivity } from "../data/activity.ts";
import { answerSound } from "../feedback/answerSound.ts";
import { GrammarCheck } from "../grammar-question/GrammarCheck.tsx";
import type { Run } from "../lesson/engine.ts";
import { askedBack, askedGrammar, showBack } from "../lesson/extras.ts";
import { saveGrammar, savePoint } from "../data/extrasStore.ts";
import { missed } from "../lesson/redo.ts";
import { WordBack } from "../lesson/WordBack.tsx";
import { MeaningCheck } from "../select-all/MeaningCheck.tsx";
import type { LessonExtra } from "./lessonExtra.ts";

export function LessonExtraStep({
  item,
  run,
  srcRef,
  header,
  onAnswer,
  onNext,
}: {
  item: LessonExtra;
  run: Run;
  srcRef: string;
  header: ReactNode;
  onAnswer: (next: Run) => void; // stays on screen until onNext
  onNext: (next?: Run) => void;
}) {
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  const answered = (right: boolean, next: Run) => {
    recordActivity("drill");
    answerSound(right);
    onAnswer(next);
  };
  return (
    <div className="session-viewport flex flex-col pt-3">
      {header}
      {item.kind === "back" ? (
        <WordBack
          {...item.back}
          srcRef={srcRef}
          onNext={() => {
            const { word, meaning, sentence } = item.back;
            onNext(showBack(run, { id: word.id, meaning, shown: sentence.id }));
          }}
        />
      ) : item.kind === "askBack" ? (
        <MeaningCheck
          word={item.word}
          {...item.question}
          onAnswer={(right) => {
            const { sentence, right: meaning } = item.question;
            const next = askedBack(run, sentence.id, right);
            answered(right, right ? next : missed(next, { kind: "back", id: item.word.id, meaning, sentence: sentence.id }));
          }}
          onNext={() => onNext()}
        />
      ) : (
        <GrammarCheck
          {...item.question}
          intro={item.intro}
          srcRef={srcRef}
          onAnswer={(right) => {
            const sentence = item.question.sentence.id;
            saveGrammar(sentence);
            if (item.intro) savePoint(item.intro.point);
            const next = askedGrammar(run, sentence, right);
            answered(right, right ? next : missed(next, { kind: "grammar", sentence }));
          }}
          onNext={() => onNext()}
        />
      )}
    </div>
  );
}
