// One question about a story. The first tap answers it; then the right choice is
// marked and the paragraph it comes from is shown.
// Without qEn it is asked in English, so there is nothing to translate.

import { useLayoutEffect, useState } from "react";
import { BottomBar, PRIMARY_BUTTON } from "../ui/BottomBar.tsx";
import type { Question } from "./quiz.ts";

const HAN = /\p{Script=Han}/u;

const LOOK = {
  open: "border-border bg-surface text-text",
  right: "border-accent bg-accent-bg text-accent-fg",
  wrong: "border-[var(--warn)] bg-surface text-[var(--warn)]",
  rest: "border-border bg-surface text-text-dim",
};

function shuffled<T>(items: T[]): T[] {
  return items
    .map((item) => ({ item, at: Math.random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);
}

export function QuestionView({
  question,
  paragraph,
  onAnswer,
  onNext,
}: {
  question: Question;
  paragraph: string;
  onAnswer: (right: boolean) => void;
  onNext: (right: boolean) => void;
}) {
  const [choices] = useState(() => shuffled(question.choices));
  const [picked, setPicked] = useState<string | null>(null);
  const [inEnglish, setInEnglish] = useState(false);
  const answer = question.choices[0][0];
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const lookOf = (zh: string) =>
    picked === null ? "open" : zh === answer ? "right" : zh === picked ? "wrong" : "rest";
  return (
    <div className="space-y-4">
      <div>
        <h1 className={`${question.qEn ? "zh " : ""}text-2xl font-medium leading-snug`}>{question.q}</h1>
        {!question.qEn ? null : inEnglish ? (
          <p className="mt-1 text-sm text-text-muted">{question.qEn}</p>
        ) : (
          <button
            type="button"
            onClick={() => setInEnglish(true)}
            className="-ml-2 min-h-11 rounded-sm px-2 text-sm text-text-muted transition-colors hover:text-accent"
          >
            Show English
          </button>
        )}
      </div>
      <div className="grid gap-2">
        {choices.map(([zh, en]) => {
          const look = lookOf(zh);
          return (
            <button
              key={zh}
              type="button"
              disabled={picked !== null}
              data-result={picked === null ? undefined : look}
              onClick={() => {
                setPicked(zh);
                onAnswer(zh === answer);
              }}
              className={`min-h-14 rounded-md border px-4 py-2 text-left transition-colors ${LOOK[look]}`}
            >
              <span className={`${HAN.test(zh) ? "zh " : ""}block text-xl`}>{zh}</span>
              {inEnglish && en ? <span className="block text-sm">{en}</span> : null}
            </button>
          );
        })}
      </div>
      {picked !== null ? (
        <>
          <p className="zh rounded-lg border border-border bg-surface p-4 text-xl leading-relaxed">
            {paragraph}
          </p>
          <BottomBar>
            <button type="button" onClick={() => onNext(picked === answer)} className={PRIMARY_BUTTON}>
              Next
            </button>
          </BottomBar>
        </>
      ) : null}
    </div>
  );
}
