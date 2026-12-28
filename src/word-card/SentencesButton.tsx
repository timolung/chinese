// Flashcard entry point: "Sentences (N)" opens the word popup straight
// into its sentence list. Local state only; never touches the session.

import { useState } from "react";
import { SentencesEntry } from "../sentences/SentencesEntry.tsx";
import { WordPopup, type WordPopupToken } from "./WordPopup.tsx";

export function SentencesButton({ id, word }: { id: string; word: string }) {
  const [token, setToken] = useState<WordPopupToken | null>(null);
  return (
    <>
      <SentencesEntry word={word} onOpen={() => setToken({ text: word, vocab_id: id })} />
      {token ? (
        <WordPopup
          token={token}
          initialView="sentences"
          onClose={() => setToken(null)}
        />
      ) : null}
    </>
  );
}
