// Flashcard example sentence with tappable words: a tapped word opens
// the word popup (same as inside the sentence list). Local state only;
// never touches the session.

import { useState } from "react";
import { useVocab } from "../data/useVocab.ts";
import { ExamplePanel } from "../ui/ExamplePanel.tsx";
import { WordPopup } from "./WordPopup.tsx";

export function ExampleWithPopup({ wordId }: { wordId: string }) {
  const vocab = useVocab();
  const [open, setOpen] = useState<{
    text: string;
    vocab_id: string | null;
  } | null>(null);
  return (
    <>
      <ExamplePanel
        wordId={wordId}
        onTokenTap={(w) => {
          const hit = vocab.find((x) => x.simplified === w);
          setOpen({ text: w, vocab_id: hit?.id ?? null });
        }}
      />
      {open ? (
        <>
          <div
            onClick={() => setOpen(null)}
            className="dim fixed inset-0 z-40 bg-black/40"
          />
          <WordPopup token={open} onClose={() => setOpen(null)} />
        </>
      ) : null}
    </>
  );
}
