// A known word that comes back for another meaning: why it is here, the new meaning, and
// a sentence with it. Nothing to answer yet.

import { useLayoutEffect, useState } from "react";
import type { Vocab } from "../data/types.ts";
import { ActionBelow } from "../select-all/ActionBelow.tsx";
import { SentenceReveal } from "../sentence-practice/SentenceReveal.tsx";
import type { Sentence } from "../sentences/types.ts";
import { SpeakButton } from "../speech/SpeakButton.tsx";
import { PRIMARY_BUTTON } from "../ui/BottomBar.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";

export function WordBack({
  word,
  known,
  meaning,
  level,
  sentence,
  srcRef,
  onNext,
}: {
  word: Vocab;
  known: string;
  meaning: string;
  level: number;
  sentence: Sentence;
  srcRef: string;
  onNext: () => void;
}) {
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <ActionBelow
      action={
        <button type="button" onClick={onNext} className={PRIMARY_BUTTON}>
          Next
        </button>
      }
    >
      <h1 className="font-display text-2xl font-medium leading-snug tracking-tight">
        A word you know, with a new meaning
      </h1>
      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <p className="zh text-5xl text-text">{word.simplified}</p>
            <p className="font-pinyin text-lg text-text-muted">{word.pinyin}</p>
          </div>
          <SpeakButton text={word.simplified} size="lg" />
        </div>
        <dl className="mt-4 grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-2">
          <dt className="text-sm text-text-dim">HSK {word.hsk_level}</dt>
          <dd className="text-base text-text-muted">{known}</dd>
          <dt className="text-sm text-accent">HSK {level}</dt>
          <dd className="text-xl text-accent">{meaning}</dd>
        </dl>
      </div>
      <SentenceReveal
        sentence={sentence}
        srcRef={srcRef}
        still
        asked={new Map(sentence.tok.flatMap((t, i) => (t === word.simplified ? [[i, true] as const] : [])))}
        onWordTap={(text) => setPopup({ text, vocab_id: text === word.simplified ? word.id : null })}
      />
      <WordPopupOverlay token={popup} onClose={() => setPopup(null)} />
    </ActionBelow>
  );
}
