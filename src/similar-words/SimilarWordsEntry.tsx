// "Easily mixed up" row in the word popup; opens SimilarWordsPanel. Hidden
// when there are no such words.

import { useOtherWords } from "./useSimilarWords.ts";

export function SimilarWordsEntry({
  word,
  onOpen,
}: {
  word: string;
  onOpen: () => void;
}) {
  const others = useOtherWords(word);
  if (others.length === 0) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      className="flex w-full items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-left text-sm text-text-muted transition-colors hover:border-accent-border hover:text-accent"
    >
      <span className="min-w-0 truncate">
        Easily mixed up: <span className="zh">{others.join(" ")}</span>
      </span>
      <span aria-hidden>→</span>
    </button>
  );
}
