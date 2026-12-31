// The grammar a word is part of, in its card: a row like "Sentences (N)", hidden
// for a word without any, and what it opens: each point, how it is used, and the
// easiest sentence with it.

import { useMemo } from "react";
import type { Corpus } from "./corpusStore.ts";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { rankSentences } from "./rank.ts";
import { SentenceList } from "./SentenceList.tsx";
import { grammarSentences, useGrammarPoints, type GrammarEntry } from "./useGrammarPoints.ts";
import { useSentenceCorpus } from "./useSentenceCorpus.ts";
import { grammarOf } from "./pointsOf.ts";

function useGrammarOf(word: string): GrammarEntry[] {
  const points = useGrammarPoints();
  return useMemo(() => (points ? grammarOf(word, points) : []), [points, word]);
}

export function GrammarEntryRow({ word, onOpen }: { word: string; onOpen: () => void }) {
  const { length } = useGrammarOf(word);
  if (length === 0) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
      className="flex w-full items-center justify-between rounded-md border border-border px-3 py-2 text-sm text-text-muted transition-colors hover:border-accent-border hover:text-accent"
    >
      <span>Grammar ({length})</span>
      <span aria-hidden>→</span>
    </button>
  );
}

export function GrammarPanel({
  word,
  onBack,
  onTokenTap,
}: {
  word: string;
  onBack: () => void;
  onTokenTap: (word: string) => void;
}) {
  const points = useGrammarOf(word);
  const corpus = useSentenceCorpus();
  return (
    <div onClick={(e) => e.stopPropagation()} className="cursor-default">
      <button type="button" onClick={onBack} className="-ml-2 min-h-11 px-2 text-sm text-text-muted hover:text-accent">
        ← {word}
      </button>
      <ul className="max-h-[60vh] divide-y divide-border overflow-y-auto overscroll-contain">
        {points.map((p) => (
          <li key={p.id} className="space-y-1 py-3">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-base font-medium text-text">{p.label}</span>
              <span className="shrink-0 text-xs text-text-dim">HSK {p.level === 7 ? "7–9" : p.level}</span>
            </p>
            <p className="text-sm leading-relaxed text-text-muted">{p.note}</p>
            {corpus ? <Example point={p} word={word} corpus={corpus} onTokenTap={onTokenTap} /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Example({
  point,
  word,
  corpus,
  onTokenTap,
}: {
  point: GrammarEntry;
  word: string;
  corpus: Corpus;
  onTokenTap: (word: string) => void;
}) {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const easiest = useMemo(() => {
    const byHeadword = new Map(vocab.map((v) => [v.simplified, v]));
    const those = grammarSentences(point, corpus).filter((s) => s.tok.includes(word));
    return rankSentences(those, word, progress, byHeadword).slice(0, 1).map((r) => r.sentence);
  }, [vocab, progress, point, corpus, word]);
  return easiest.length ? (
    <SentenceList sentences={easiest} srcRef={corpus.srcRef} target={word} onTokenTap={onTokenTap} />
  ) : null;
}
