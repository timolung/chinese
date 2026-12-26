// Flashcard entry point: "Sentences (N)" opens the word popup straight
// into its sentence list. Local state only; never touches the session.

import { useState } from "react";
import { SentencesEntry } from "../sentences/SentencesEntry.tsx";
import { WordPopup } from "./WordPopup.tsx";

export function SentencesButton({ id, word }: { id: string; word: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SentencesEntry word={word} onOpen={() => setOpen(true)} />
      {open ? (
        <>
          <div
            onClick={() => setOpen(false)}
            className="dim fixed inset-0 z-40 bg-black/40"
          />
          <WordPopup
            token={{ text: word, vocab_id: id }}
            initialView="sentences"
            onClose={() => setOpen(false)}
          />
        </>
      ) : null}
    </>
  );
}
