// Collapsible sentence section for full-page word views (word detail).
// Collapsed by default; tap the header to expand.

import { useState } from "react";
import { SentenceList } from "./SentenceList.tsx";
import { useSentenceCorpus } from "./useSentenceCorpus.ts";

export function WordSentences({
  word,
  onTokenTap,
}: {
  word: string;
  onTokenTap: (word: string) => void;
}) {
  const corpus = useSentenceCorpus();
  const [open, setOpen] = useState(false);
  const sentences = corpus?.byWord.get(word);
  if (corpus && !sentences?.length) return null;
  return (
    <section className="rounded-lg border border-border bg-surface">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        data-tap="tint"
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm text-text-muted transition-colors hover:text-accent"
      >
        <span>Sentences{sentences ? ` (${sentences.length})` : ""}</span>
        <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      {open ? (
        <div className="border-t border-border px-4">
          {corpus && sentences ? (
            <SentenceList
              sentences={sentences}
              srcRef={corpus.srcRef}
              target={word}
              onTokenTap={onTokenTap}
            />
          ) : (
            <p className="py-3 text-sm text-text-dim">Loading…</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
