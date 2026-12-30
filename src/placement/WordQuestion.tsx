// One question of a test: a word in characters, four meanings and "Don't know". Says nothing about
// right or wrong; the next one follows at once.

import { useMemo } from "react";
import type { Vocab } from "../data/types.ts";
import { choicesFor, meaningOf } from "./choices.ts";

const CHOICE = "min-h-12 w-full rounded-lg border border-border bg-surface px-4 py-2 text-left text-text";

export function WordQuestion({ word, vocab, onAnswer }: {
  word: Vocab;
  vocab: Vocab[];
  onAnswer: (right: boolean) => void;
}) {
  const choices = useMemo(() => choicesFor(word, vocab), [word, vocab]);
  return (
    <div>
      <p className="zh py-8 text-center text-6xl font-medium text-text">{word.simplified}</p>
      <div className="space-y-2">
        {choices.map((choice) => (
          <button key={choice} type="button" className={CHOICE} onClick={() => onAnswer(choice === meaningOf(word))}>
            {choice}
          </button>
        ))}
        <button type="button" className={`${CHOICE} mt-4 text-center text-text-muted`} onClick={() => onAnswer(false)}>
          Don't know
        </button>
      </div>
    </div>
  );
}
