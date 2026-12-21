// Word with pinyin floated above and an optional short gloss below.
// The annotations are absolutely positioned so showing/hiding hints never
// moves any text: callers reserve the vertical room (tall line-height or a
// fixed tile/button height). Not <ruby>, which iOS Safari lays out inline.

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
    <span className="relative inline-block leading-none">
      {children}
      {pinyin ? (
        <span className="pointer-events-none absolute bottom-full mb-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap font-display text-[0.45em] leading-none text-text-dim">
          {pinyin}
        </span>
      ) : null}
      {gloss ? (
        <span className="pointer-events-none absolute left-1/2 top-full mt-0.5 line-clamp-2 w-max max-w-[8em] -translate-x-1/2 text-center font-sans text-[0.4em] leading-tight text-text-dim">
          {gloss}
        </span>
      ) : null}
    </span>
  );
}
