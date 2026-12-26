// Recap popup: the practiced sentence with tappable words, +py/+en reveal
// and audio. Sits below the word card (z-30) so a tapped word opens on top.

import { SentenceRow } from "../sentences/SentenceRow.tsx";
import { stopSentence } from "../sentences/playSentence.ts";
import type { Sentence } from "../sentences/types.ts";

export function RecapSentence({
  sentence,
  srcRef,
  target,
  unknown,
  isVocab,
  onTokenTap,
  onClose,
}: {
  sentence: Sentence;
  srcRef: string;
  target: string;
  unknown: number;
  isVocab: (word: string) => boolean;
  onTokenTap: (word: string) => void;
  onClose: () => void;
}) {
  const close = () => {
    stopSentence();
    onClose();
  };
  return (
    <>
      <div onClick={close} className="dim fixed inset-0 z-30 bg-black/40" />
      <div className="rise fixed inset-x-3 top-1/4 z-30 mx-auto max-w-lg rounded-xl border border-border bg-surface p-4 shadow-xl">
        <div className="flex items-center justify-between">
          <span className="text-xs uppercase tracking-wide text-text-dim">Sentence</span>
          <button onClick={close} className="text-sm text-text-muted hover:text-accent">
            Close
          </button>
        </div>
        <ul>
          <SentenceRow
            sentence={sentence}
            srcRef={srcRef}
            unknown={unknown}
            target={target}
            isVocab={isVocab}
            onTokenTap={onTokenTap}
          />
        </ul>
      </div>
    </>
  );
}
