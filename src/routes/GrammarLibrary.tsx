// Library → Grammar tab: browse sentences by grammar point.
// Thin orchestrator; views live in src/sentences/.

import { useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { LibraryTabs } from "../ui/LibraryTabs.tsx";
import { ReviewTabs } from "../ui/ReviewTabs.tsx";
import { WordPopup, type WordPopupToken } from "../word-card/WordPopup.tsx";
import { useSentenceCorpus } from "../sentences/useSentenceCorpus.ts";
import { GrammarBrowser } from "../sentences/GrammarBrowser.tsx";

export function GrammarLibrary() {
  const [sp, setSp] = useSearchParams();
  const grammarId = sp.get("g");
  const corpus = useSentenceCorpus();
  const vocab = useVocab();
  const [popup, setPopup] = useState<WordPopupToken | null>(null);

  const selectGrammar = (id: string | null) => setSp(id ? { g: id } : {});
  const onTokenTap = useCallback(
    (word: string) => {
      const v = vocab.find((x) => x.simplified === word);
      setPopup({ text: word, vocab_id: v?.id ?? null });
    },
    [vocab],
  );

  return (
    <div className="space-y-5">
      <ReviewTabs />
      <LibraryTabs />
      <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
        Grammar
      </h1>
      <p className="-mt-3 text-sm text-text-muted">
        Pick a pattern and read sentences that use it, easiest first.
      </p>

      {!corpus ? (
        <p className="text-sm text-text-dim">Loading sentences…</p>
      ) : (
        <GrammarBrowser
          corpus={corpus}
          selected={grammarId}
          onSelect={selectGrammar}
          onTokenTap={onTokenTap}
        />
      )}

      {popup ? (
        <>
          <div
            onClick={() => setPopup(null)}
            className="fixed inset-0 z-40 bg-black/40"
          />
          <WordPopup token={popup} onClose={() => setPopup(null)} />
        </>
      ) : null}
    </div>
  );
}
