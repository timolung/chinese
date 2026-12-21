// "Sentences (N)" row in the word popup / flashcard. Hidden when the
// word has no sentences.

import { useSentenceCount } from "./useSentenceCorpus.ts";

export function SentencesEntry({
  word,
  onOpen,
}: {
  word: string;
  onOpen: () => void;
}) {
  const n = useSentenceCount(word);
  if (n === 0) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      className="flex w-full items-center justify-between rounded-md border border-border px-3 py-2 text-sm text-text-muted transition-colors hover:border-accent-border hover:text-accent"
    >
      <span>Sentences{n === null ? "" : ` (${n})`}</span>
      <span aria-hidden>→</span>
    </button>
  );
}
