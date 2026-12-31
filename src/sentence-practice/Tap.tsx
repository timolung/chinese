// Make a vocab word tappable (opens its word card via onWordTap).
// Non-vocab text, or no handler, renders as plain inline content.

import { useMemo, type ReactNode } from "react";
import { useVocab } from "../data/useVocab.ts";
import { autoSpeak } from "../speech/autoSpeak.ts";

export function useIsVocab(): (word: string) => boolean {
  const vocab = useVocab();
  return useMemo(() => {
    const s = new Set(vocab.map((v) => v.simplified));
    return (w: string) => s.has(w);
  }, [vocab]);
}

export function Tap({
  word,
  onWordTap,
  isVocab,
  className = "",
  underline = true,
  children,
}: {
  word: string;
  onWordTap?: (word: string) => void;
  isVocab: (word: string) => boolean;
  className?: string;
  // Dotted underline marks the word as tappable. In a question not answered
  // yet only new words have it (useUnfamiliar); the others open all the same.
  underline?: boolean;
  children?: ReactNode;
}) {
  if (!onWordTap || !isVocab(word))
    return <span className={className}>{children ?? word}</span>;
  return (
    <button
      type="button"
      data-tap="tint"
      onClick={(e) => {
        e.stopPropagation();
        onWordTap(word);
        autoSpeak("sentenceWords", word);
      }}
      className={
        "rounded-sm transition-colors hover:bg-surface-raised " +
        (underline
          ? "underline decoration-text-dim/50 decoration-dotted underline-offset-[6px] "
          : "") +
        className
      }
    >
      {children ?? word}
    </button>
  );
}
