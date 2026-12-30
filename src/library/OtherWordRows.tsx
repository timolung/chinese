// Rows of the Dictionary for words outside the HSK list. They have no page and no
// progress, so a tap opens their card, and there is nothing to star or mark.

import { useState } from "react";
import { autoSpeak } from "../speech/autoSpeak.ts";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";
import type { OtherWord } from "./otherWords.ts";

export function OtherWordRows({ words }: { words: OtherWord[] }) {
  const [open, setOpen] = useState<WordPopupToken | null>(null);
  return (
    <>
      {words.map(({ word, pinyin, english }) => (
        <li key={word}>
          <button
            type="button"
            data-tap="tint"
            onClick={() => {
              autoSpeak("library", word);
              setOpen({ text: word, vocab_id: null, cedict: { pinyin, english } });
            }}
            className="block w-full px-3 py-3 text-left sm:px-4"
          >
            <span className="flex items-baseline gap-2">
              <span className="zh text-2xl text-text">{word}</span>
              <span className="truncate text-sm text-text-muted">{pinyin}</span>
            </span>
            <span className="mt-1 block truncate text-xs text-text-muted">{english[0]}</span>
          </button>
        </li>
      ))}
      {open ? <WordPopupOverlay token={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
