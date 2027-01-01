// The flashcard front: big character with discreet sound and
// pinyin-peek controls below. The "reveal" surfaces the full detail
// panel below the card — the card itself doesn't change.

import { useState, useEffect } from "react";
import { SpeakButton } from "../speech/SpeakButton.tsx";
import { useReviewPrefs } from "../settings/useReviewPrefs.ts";
import type { Vocab } from "../data/types.ts";
import { AlsoRight } from "./AlsoRight.tsx";
import { EnglishFront } from "./EnglishFront.tsx";

type Props = {
  card: Vocab;
  flipped: boolean;
  english?: boolean; // on the front; the character comes with the back
  onFlip: () => void;
};

export function ReviewCard({ card, flipped, english = false, onFlip }: Props) {
  const { showFrontHints } = useReviewPrefs();
  const front = english && !flipped;
  const hints = showFrontHints && !flipped && !english;
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    setPeek(false);
  }, [card.id]);

  return (
    <div
      data-flashcard
      onClick={() => !flipped && onFlip()}
      className={
        "flex grow shrink-0 basis-auto flex-col rounded-lg border border-border bg-surface p-5 transition-colors duration-200 " +
        (flipped ? "min-h-28" : "min-h-48 cursor-pointer select-none hover:border-accent-border")
      }
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        {front ? (
          <EnglishFront card={card} />
        ) : (
          <div className="zh break-all text-center text-[clamp(2.75rem,15vw,4.5rem)] leading-none text-text">
            {card.simplified}
          </div>
        )}
        {english && flipped ? <AlsoRight card={card} /> : null}
        {hints ? (
          <div
            className={
              "font-pinyin text-xl transition-opacity duration-200 " +
              (peek ? "text-text-muted opacity-100" : "select-none opacity-0")
            }
            aria-hidden={!peek}
          >
            {card.pinyin}
          </div>
        ) : null}
      </div>
      {hints ? (
        <div className="flex items-center justify-center gap-2">
          <SpeakButton text={card.simplified} size="lg" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPeek((p) => !p);
            }}
            aria-pressed={peek}
            className={
              "min-h-11 rounded-full border px-3 text-xs transition-colors duration-150 " +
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
