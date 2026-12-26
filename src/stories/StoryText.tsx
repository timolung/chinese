// The words of a story: each one tappable, tinted by how well it is known.
// While the story is read aloud, also marks the sentence and the character
// being spoken; neither moves the text.

import { memo } from "react";
import type { ProgressRow } from "../data/types.ts";
import type { CaptionToken } from "../video/types.ts";
import { tokenClass, tokenStateFrom } from "../ui/tokenStyles.ts";

export type DisplayToken = CaptionToken & { kind: "word" | "punct" };

// Positions in the paragraph's text.
type Reading = { start: number; end: number; char: number | null };

type Props = {
  tokens: DisplayToken[];
  progress: Record<string, ProgressRow>;
  pressed: CaptionToken | null;
  onTap: (token: CaptionToken) => void;
  reading?: Reading | null;
};

export function StoryLine({ tokens, progress, pressed, onTap, reading }: Props) {
  let end = 0;
  return tokens.map((t, i) => {
    const start = end;
    end += t.text.length;
    const inSentence =
      !!reading && start < reading.end && end > reading.start;
    const char =
      inSentence && reading.char !== null && reading.char >= start && reading.char < end
        ? reading.char - start
        : null;
    return (
      <span key={i} className={inSentence ? "bg-accent-bg/60" : undefined}>
        <Token
          token={t}
          progress={progress}
          isActive={pressed === t}
          onTap={onTap}
          char={char}
        />
      </span>
    );
  });
}

export const StoryParagraph = memo(function StoryParagraph({
  index,
  onPlayFrom,
  onEnglish,
  ...line
}: Props & {
  index: number;
  onPlayFrom?: (paragraph: number) => void; // absent when speech isn't available
  onEnglish?: (paragraph: number) => void; // absent when it has no English
}) {
  return (
    <p className="zh relative">
      {onPlayFrom ? (
        <button
          type="button"
          aria-label="Read aloud from here"
          onClick={() => onPlayFrom(index)}
          // In the margin, so it takes no room from the text.
          className="absolute -left-7 top-0 flex h-10 w-7 touch-manipulation items-center justify-center text-text-dim transition-colors hover:text-accent"
        >
          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden="true">
            <path d="M7 5v14l12-7z" />
          </svg>
        </button>
      ) : null}
      <StoryLine {...line} />
      {onEnglish ? (
        <button
          type="button"
          aria-label="Show in English"
          onClick={() => onEnglish(index)}
          // Right after the last word. The larger tap area takes no room.
          className="relative ml-2 inline-flex h-6 touch-manipulation items-center rounded border border-border px-1.5 align-middle font-sans text-[11px] font-medium leading-none text-text-dim transition-colors after:absolute after:-inset-x-1 after:-inset-y-2 hover:border-accent-border hover:text-accent"
        >
          EN
        </button>
      ) : null}
    </p>
  );
});

function Token({
  token,
  progress,
  isActive,
  onTap,
  char,
}: {
  token: DisplayToken;
  progress: Record<string, ProgressRow>;
  isActive: boolean;
  onTap: (token: CaptionToken) => void;
  char: number | null;
}) {
  if (token.kind === "punct")
    return <span className="text-text-dim">{token.text}</span>;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTap(token);
      }}
      data-tap="tint"
      className={`touch-manipulation ${tokenClass(tokenStateFrom(token, progress, isActive))}`}
    >
      {char === null ? (
        token.text
      ) : (
        <>
          {token.text.slice(0, char)}
          <span data-reading className="rounded-sm bg-accent text-bg">
            {token.text[char]}
          </span>
          {token.text.slice(char + 1)}
        </>
      )}
    </button>
  );
}
