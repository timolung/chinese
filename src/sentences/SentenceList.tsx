// Ranked list of sentences with "show more". Shared by the word popup,
// word detail page, and grammar browser.

import { useMemo, useState } from "react";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import type { Vocab } from "../data/types.ts";
import { rankSentences } from "./rank.ts";
import { SentenceRow } from "./SentenceRow.tsx";
import type { Sentence } from "./types.ts";

const PAGE = 20;

type Props = {
  sentences: Sentence[];
  srcRef: string;
  target: string | null;
  onTokenTap: (word: string) => void;
};

export function SentenceList({
  sentences,
  srcRef,
  target,
  onTokenTap,
}: Props) {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const [limit, setLimit] = useState(PAGE);

  const vocabByHeadword = useMemo(() => {
    const m = new Map<string, Vocab>();
    for (const v of vocab) m.set(v.simplified, v);
    return m;
  }, [vocab]);

  const ranked = useMemo(
    () => rankSentences(sentences, target, progress, vocabByHeadword),
    [sentences, target, progress, vocabByHeadword],
  );

  const isVocab = (w: string) => vocabByHeadword.has(w);

  return (
    <div>
      <ul className="divide-y divide-border">
        {ranked.slice(0, limit).map(({ sentence, unknown }) => (
          <SentenceRow
            key={sentence.id}
            sentence={sentence}
            srcRef={srcRef}
            unknown={unknown}
            target={target}
            isVocab={isVocab}
            onTokenTap={onTokenTap}
          />
        ))}
      </ul>
      {ranked.length > limit ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setLimit(limit + PAGE);
          }}
          className="mt-2 w-full rounded-md border border-border py-2 text-sm text-text-muted hover:text-accent"
        >
          Show more ({ranked.length - limit})
        </button>
      ) : null}
    </div>
  );
}
