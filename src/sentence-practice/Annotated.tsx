// Word with pinyin stacked above and (optionally) a short gloss below.
// Used instead of <ruby>, which iOS Safari won't stack multi-line.

import type { ReactNode } from "react";

export function Annotated({
  pinyin,
  gloss,
  children,
}: {
  pinyin?: string;
  gloss?: string;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex flex-col items-center align-bottom leading-tight">
      {pinyin ? (
        <span className="font-display text-[0.45em] text-text-dim">{pinyin}</span>
      ) : null}
      <span>{children}</span>
      {gloss ? (
        <span className="max-w-[8em] whitespace-normal text-center font-sans text-[0.4em] text-text-dim">
          {gloss}
        </span>
      ) : null}
    </span>
  );
}
