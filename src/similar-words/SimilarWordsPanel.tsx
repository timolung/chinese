// The words a word is easily mixed up with, rendered inside the word popup.

import { SimilarWordsList } from "./SimilarWordsList.tsx";

type Props = {
  word: string;
  onBack: () => void;
  onWordTap: (word: string) => void;
};

export function SimilarWordsPanel({ word, onBack, onWordTap }: Props) {
  return (
    <div onClick={(e) => e.stopPropagation()} className="cursor-default">
      <button
        type="button"
        onClick={onBack}
        className="mb-1 text-sm text-text-muted hover:text-accent"
      >
        ← {word}
      </button>
      <div className="clear-both max-h-[60vh] overflow-y-auto overscroll-contain">
        <SimilarWordsList word={word} onWordTap={onWordTap} />
      </div>
    </div>
  );
}
