// The grammar question on screen. One tap answers; then the question turns into the
// sentence with its sound, pinyin and English, and says why.

import { useState } from "react";
import { ActionBelow } from "../select-all/ActionBelow.tsx";
import { SentenceReveal } from "../sentence-practice/SentenceReveal.tsx";
import { PRIMARY_BUTTON } from "../ui/BottomBar.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";
import type { GrammarIntro } from "./intro.ts";
import { NewGrammar } from "./NewGrammar.tsx";
import type { GrammarQuestion } from "./pick.ts";

export function GrammarCheck({
  sentence,
  right,
  choices,
  pattern,
  why,
  intro,
  srcRef,
  onAnswer,
  onNext,
}: GrammarQuestion & { intro?: GrammarIntro | null; srcRef: string; onAnswer: (right: boolean) => void; onNext: () => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const done = picked !== null;
  return (
    <ActionBelow
      action={
        // There from the start, so nothing moves.
        <button type="button" disabled={!done} onClick={onNext} className={PRIMARY_BUTTON + " disabled:opacity-40"}>
          Next
        </button>
      }
    >
      {intro ? <NewGrammar {...intro} /> : null}
      <h1 className="font-display text-2xl font-medium leading-snug tracking-tight">
        {pattern ? (
          <>
            What does <span className="zh">{pattern}</span> mean here?
          </>
        ) : (
          "Which one is right?"
        )}
      </h1>
      {done ? (
        <SentenceReveal
          sentence={sentence}
          srcRef={srcRef}
          right={picked === right}
          onWordTap={(text) => setPopup({ text, vocab_id: null })}
        />
      ) : pattern ? (
        <p className="zh text-3xl leading-[1.6] text-text">{sentence.zh}</p>
      ) : (
        <p className="text-lg text-text-muted">{sentence.en}</p>
      )}
      {done && why && !intro ? (
        <p className="rounded-lg border border-border px-3 py-2 text-base text-text-muted">{why}</p>
      ) : null}
      <div className="grid gap-2">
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
              className={`min-h-14 rounded-md border px-4 py-2 text-left leading-snug transition-colors ${pattern ? "text-base" : "zh text-xl"} ${look}`}
            >
              {c}
            </button>
          );
        })}
      </div>
      <WordPopupOverlay token={popup} onClose={() => setPopup(null)} />
    </ActionBelow>
  );
}
