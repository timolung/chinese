// Word with pinyin floated above and an optional short gloss below.
// The annotations are absolutely positioned so hints never move text up or
// down: callers reserve the vertical room (tall line-height or a fixed
// tile/button height). Sideways, `fit` makes the word as wide as its hints;
// in a sentence, see useSpreadHints. Not <ruby>, which iOS Safari lays out
// inline.

import type { ReactNode } from "react";

const PINYIN = "whitespace-nowrap font-display text-[0.45em] leading-none";
const GLOSS = "w-max max-w-[8em] text-center font-sans text-[0.4em] leading-tight";

export function Annotated({
  pinyin,
  gloss,
  fit = false,
  children,
}: {
  pinyin?: string;
  gloss?: string;
  fit?: boolean;
  children: ReactNode;
}) {
  return (
    <span data-hinted className="relative inline-block text-center leading-none">
      {children}
      {pinyin ? (
        <span className={`pointer-events-none absolute bottom-full mb-0.5 left-1/2 -translate-x-1/2 text-text-dim ${PINYIN}`}>
          {pinyin}
        </span>
      ) : null}
      {gloss ? (
        <span className={`pointer-events-none absolute left-1/2 top-full mt-0.5 line-clamp-2 -translate-x-1/2 text-text-dim ${GLOSS}`}>
          {gloss}
        </span>
      ) : null}
      {fit ? (
        // Unseen copies that only take up width. They may use most of the
        // tile's own padding before it has to grow.
        <span aria-hidden="true" className="invisible -mx-2 block h-0 overflow-hidden">
          {pinyin ? <span className={`block w-max ${PINYIN}`}>{pinyin}</span> : null}
          {gloss ? <span className={`block ${GLOSS}`}>{gloss}</span> : null}
        </span>
      ) : null}
    </span>
  );
}
