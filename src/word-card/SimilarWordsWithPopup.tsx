// The "Easily mixed up" panel for full pages and flashcards: a tapped word
// opens the word popup.

import { useState } from "react";
import { useVocab } from "../data/useVocab.ts";
import { SimilarWords } from "../similar-words/SimilarWords.tsx";
import type { WordPopupToken } from "./WordPopup.tsx";
import { WordPopupOverlay } from "./WordPopupOverlay.tsx";

export function SimilarWordsWithPopup({ word }: { word: string }) {
  const vocab = useVocab();
  const [open, setOpen] = useState<WordPopupToken | null>(null);
  return (
    <>
      <SimilarWords
        word={word}
        onWordTap={(w) => {
          const hit = vocab.find((x) => x.simplified === w);
          setOpen({ text: w, vocab_id: hit?.id ?? null });
        }}
      />
      <WordPopupOverlay token={open} onClose={() => setOpen(null)} />
    </>
  );
}
