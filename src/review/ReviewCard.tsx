// The flashcard front: big character with discreet sound and
// pinyin-peek controls below. The "reveal" surfaces the full detail
// panel below the card — the card itself doesn't change.

import { useState, useEffect } from "react";
import { SpeakButton } from "../speech/SpeakButton.tsx";
import { useReviewPrefs } from "../settings/useReviewPrefs.ts";
import type { Vocab } from "../data/types.ts";

type Props = {
  card: Vocab;
  flipped: boolean;
  onFlip: () => void;
};

export function ReviewCard({ card, flipped, onFlip }: Props) {
  const { showFrontHints } = useReviewPrefs();
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    setPeek(false);
  }, [card.id]);

  return (
    <div
      onClick={() => !flipped && onFlip()}
      className={
        "flex flex-1 flex-col rounded-lg border border-border bg-surface p-5 transition-colors duration-200 " +
        (flipped ? "" : "cursor-pointer select-none hover:border-accent-border")
      }
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <div className="zh text-7xl leading-none text-text">
          {card.simplified}
        </div>
        {!flipped && showFrontHints ? (
          <div
            className={
              "font-display text-xl transition-opacity duration-200 " +
              (peek ? "text-text-muted opacity-100" : "select-none opacity-0")
            }
            aria-hidden={!peek}
          >
            {card.pinyin}
          </div>
        ) : null}
      </div>
      {!flipped && showFrontHints ? (
        <div className="flex items-center justify-center gap-2">
          <SpeakButton text={card.simplified} size="md" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPeek((p) => !p);
            }}
            aria-pressed={peek}
            className={
              "rounded-full border px-3 py-1.5 text-xs transition-colors duration-150 " +
              (peek
                ? "border-accent-border bg-accent-bg text-accent-fg"
                : "border-border bg-surface-raised text-text-muted hover:border-accent-border hover:text-accent")
            }
          >
            {peek ? "Hide pinyin" : "Show pinyin"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
