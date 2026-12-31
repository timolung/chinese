// Shows it, and saves in the lesson that it was done.

import { useLayoutEffect, type ReactNode } from "react";
import { recordActivity } from "../data/activity.ts";
import { answerSound } from "../feedback/answerSound.ts";
import { GrammarCheck } from "../grammar-question/GrammarCheck.tsx";
import type { Run } from "../lesson/engine.ts";
import { askedBack, askedGrammar, showBack } from "../lesson/extras.ts";
import { saveGrammar, saveMeaning } from "../lesson/extrasStore.ts";
import { WordBack } from "../lesson/WordBack.tsx";
import { MeaningCheck } from "../select-all/MeaningCheck.tsx";
import { backKey } from "./lessonBack.ts";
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
            saveMeaning(backKey(word.simplified, meaning));
            onNext(showBack(run, { id: word.id, meaning, shown: sentence.id }));
          }}
        />
      ) : item.kind === "askBack" ? (
        <MeaningCheck
          word={item.word}
          {...item.question}
          onAnswer={(right) => answered(right, askedBack(run, right))}
          onNext={() => onNext()}
        />
      ) : (
        <GrammarCheck
          {...item.question}
          srcRef={srcRef}
          onAnswer={(right) => {
            saveGrammar(item.question.sentence.id);
            answered(right, askedGrammar(run, item.question.sentence.id, right));
          }}
          onNext={() => onNext()}
        />
      )}
    </div>
  );
}
