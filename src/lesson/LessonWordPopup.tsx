// Definition popup for a word tapped in the lessons list or a summary.

import { useMemo } from "react";
import type { Vocab } from "../data/types.ts";
import { WordPopup } from "../word-card/WordPopup.tsx";

export function LessonWordPopup({
  word,
  onClose,
}: {
  word: Vocab | undefined;
  onClose: () => void;
}) {
  // Stable identity: WordPopup resets its view when the token changes.
  const token = useMemo(
    () => (word ? { text: word.simplified, vocab_id: word.id } : null),
    [word],
  );
  if (!token) return null;
  return (
    <>
      <div onClick={onClose} className="dim fixed inset-0 z-40 bg-black/40" />
      <WordPopup token={token} onClose={onClose} />
    </>
  );
}
