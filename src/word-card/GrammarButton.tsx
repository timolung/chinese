// "Grammar (N)" on a flashcard: opens the word popup straight into it. Like SentencesButton.

import { useState } from "react";
import { GrammarEntryRow } from "../sentences/GrammarOfWord.tsx";
import { WordPopup, type WordPopupToken } from "./WordPopup.tsx";

export function GrammarButton({ id, word }: { id: string; word: string }) {
  const [token, setToken] = useState<WordPopupToken | null>(null);
  return (
    <>
      <GrammarEntryRow word={word} onOpen={() => setToken({ text: word, vocab_id: id })} />
      {token ? <WordPopup token={token} initialView="grammar" onClose={() => setToken(null)} /> : null}
    </>
  );
}
