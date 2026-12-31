// Shared word header: glyph + speak, pinyin + POS, meta line. Used by
// every word-card surface (WordDetail, Review back, WordPopup,
// CharBreakdownPopup) so they share one look per size.

import type { ReactNode } from "react";
import { SpeakButton } from "../speech/SpeakButton.tsx";
import { PosBadge } from "./PosBadge.tsx";

export type WordCardSize = "lg" | "md" | "sm";

type Props = {
  text: string;
  pinyin?: string;
  pos?: string | null;
  meta?: ReactNode;
  // Beside the part of speech, e.g. a "2 readings" tag.
  tags?: ReactNode;
  size?: WordCardSize;
  // Review back hides the glyph — the flashcard front already shows it.
  showGlyph?: boolean;
  speak?: boolean;
};

const glyphClass: Record<WordCardSize, string> = {
  lg: "text-6xl",
  md: "text-5xl",
  sm: "text-4xl",
};

const pinyinClass: Record<WordCardSize, string> = {
  lg: "text-xl",
  md: "text-base",
  sm: "text-sm",
};

export function WordHeader({
  text,
  pinyin,
  pos,
  meta,
  tags,
  size = "lg",
  showGlyph = true,
  speak = true,
}: Props) {
  const speakBtn = speak ? (
    <SpeakButton text={text} size={size === "lg" ? "lg" : "md"} />
  ) : null;
  const hasPinyinRow = Boolean(pinyin || pos || tags);
  return (
    <div>
      {showGlyph ? (
        <div className="flex items-center gap-3">
          <div className={"zh text-text " + glyphClass[size]}>{text}</div>
          {speakBtn}
        </div>
      ) : null}
      {hasPinyinRow || (!showGlyph && speakBtn) ? (
        <div
          className={
            "flex flex-wrap items-center gap-x-2 gap-y-1 " + (showGlyph ? "mt-1" : "")
          }
        >
          {pinyin ? (
            <span
              className={
                "font-pinyin font-medium text-text " + pinyinClass[size]
              }
            >
              {pinyin}
            </span>
          ) : null}
          {pos ? <PosBadge pos={pos} /> : null}
          {tags}
          {!showGlyph ? speakBtn : null}
        </div>
      ) : null}
      {meta ? <div className="mt-1 text-xs text-text-dim">{meta}</div> : null}
    </div>
  );
}
