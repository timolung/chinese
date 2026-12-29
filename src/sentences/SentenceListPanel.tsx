// Sentence view for one word, rendered inside the word popup.

import { SentenceList } from "./SentenceList.tsx";
import { useSentenceCorpus } from "./useSentenceCorpus.ts";

type Props = {
  word: string;
  onBack: () => void;
  onTokenTap: (word: string) => void;
};

export function SentenceListPanel({ word, onBack, onTokenTap }: Props) {
  const corpus = useSentenceCorpus();
  const sentences = corpus?.byWord.get(word) ?? [];

  return (
    <div onClick={(e) => e.stopPropagation()} className="cursor-default">
      <div className="mb-1 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="text-sm text-text-muted hover:text-accent"
        >
          ← {word}
        </button>
        <span className="text-xs text-text-dim">
          {corpus ? `${sentences.length} sentences` : "loading…"}
        </span>
      </div>
      <div className="clear-both max-h-[60vh] overflow-y-auto overscroll-contain">
        {corpus ? (
          <SentenceList
            sentences={sentences}
            srcRef={corpus.srcRef}
            target={word}
            onTokenTap={onTokenTap}
          />
        ) : null}
      </div>
    </div>
  );
}
