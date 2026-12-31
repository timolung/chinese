// "What does 花 mean here?" One tap answers. Then the sentence shows its pinyin
// and English, and the word opens its card.

import { useState } from "react";
import type { Vocab } from "../data/types.ts";
import { Tap, useIsVocab } from "../sentence-practice/Tap.tsx";
import { useUnfamiliar } from "../sentence-practice/useUnfamiliar.ts";
import { segmentSentence } from "../sentences/segments.ts";
import type { Sentence } from "../sentences/types.ts";
import { PRIMARY_BUTTON } from "../ui/BottomBar.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { ActionBelow } from "./ActionBelow.tsx";
import { QuestionWord } from "./QuestionWord.tsx";

export function MeaningCheck({
  word,
  sentence,
  right,
  choices,
  onAnswer,
  onNext,
}: {
  word: Vocab;
  sentence: Sentence;
  right: string;
  choices: string[];
  onAnswer: (right: boolean) => void;
  onNext: () => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const isVocab = useIsVocab();
  const unfamiliar = useUnfamiliar();
  const done = picked !== null;
  const open = (text: string) =>
    setPopup({ text, vocab_id: text === word.simplified ? word.id : null });

  return (
    <ActionBelow
      action={
        // There from the start, so nothing moves.
        <button type="button" disabled={!done} onClick={onNext} className={PRIMARY_BUTTON + " disabled:opacity-40"}>
          Next
        </button>
      }
    >
      <h1 className="font-display text-2xl font-medium leading-snug tracking-tight">
        What does{" "}
        <QuestionWord onOpen={done ? () => open(word.simplified) : undefined}>{word.simplified}</QuestionWord> mean here?
      </h1>
      <p className="zh text-3xl leading-[1.6] text-text">
        {segmentSentence(sentence).map((seg, i) =>
          seg.kind !== "token" ? (
            <span key={i}>{seg.text}</span>
          ) : seg.text === word.simplified ? (
            <span key={i} className="text-accent">{seg.text}</span>
          ) : (
            <Tap key={i} word={seg.text} onWordTap={open} isVocab={isVocab} underline={done || !!unfamiliar(seg.text)} className="mx-0.5" />
          ),
        )}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {choices.map((c) => {
          const look = !done
            ? "border-border bg-surface text-text"
            : c === right
              ? "border-accent bg-accent-bg text-accent-fg"
              : c === picked
                ? "border-[var(--warn)] bg-surface text-[var(--warn)]"
                : "border-border bg-surface text-text-dim";
          return (
            <button
              key={c}
              type="button"
              aria-pressed={c === picked}
              disabled={done}
              onClick={() => {
                setPicked(c);
                onAnswer(c === right);
              }}
              className={`flex min-h-16 min-w-0 items-center justify-center rounded-md border px-2 py-1 text-base leading-tight transition-colors ${look}`}
            >
              {c}
            </button>
          );
        })}
      </div>
      {done ? (
        <div className="space-y-1">
          <p className="text-base text-text-muted">{sentence.py}</p>
          <p className="text-base text-text-dim">{sentence.en}</p>
        </div>
      ) : null}
      <WordPopupOverlay token={popup} onClose={() => setPopup(null)} />
    </ActionBelow>
  );
}
