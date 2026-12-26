// "Easily mixed up" on full pages and flashcards. Closed, it only names the
// words; hidden when there are none.

import { useState } from "react";
import { SimilarWordsList } from "./SimilarWordsList.tsx";
import { useOtherWords } from "./useSimilarWords.ts";

export function SimilarWords({
  word,
  onWordTap,
}: {
  word: string;
  onWordTap: (word: string) => void;
}) {
  const others = useOtherWords(word);
  const [open, setOpen] = useState(false);
  if (others.length === 0) return null;
  return (
    <section
      onClick={(e) => e.stopPropagation()}
      className="rounded-md border border-border"
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        data-tap="tint"
        className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm text-text-muted transition-colors hover:text-accent"
      >
        <span className="min-w-0 truncate">
          Easily mixed up: <span className="zh">{others.join(" ")}</span>
        </span>
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      {open ? (
        <div className="border-t border-border px-3">
          <SimilarWordsList word={word} onWordTap={onWordTap} />
        </div>
      ) : null}
    </section>
  );
}
