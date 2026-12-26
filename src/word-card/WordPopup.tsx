// Bottom-sheet word card shown when tapping a word in video, feed,
// stories, story summary, or the review recap.

import { useState } from "react";
import { useVocab } from "../data/useVocab.ts";
import { useEnrichmentEntry } from "../data/useEnrichment.ts";
import { CardActions } from "../ui/CardActions.tsx";
import { WordHeader } from "../ui/WordHeader.tsx";
import { WordGlosses } from "../ui/WordGlosses.tsx";
import { vocabMeta } from "../ui/vocabMeta.ts";
import { BreakdownWithDrillDown } from "../breakdown-drilldown/BreakdownWithDrillDown.tsx";
import { SentencesEntry } from "../sentences/SentencesEntry.tsx";
import { SimilarWordsEntry } from "../similar-words/SimilarWordsEntry.tsx";
import { SimilarWordsPanel } from "../similar-words/SimilarWordsPanel.tsx";
import { WordStats } from "../ui/WordStats.tsx";
import { SentenceListPanel } from "../sentences/SentenceListPanel.tsx";
import { OtherReadings } from "./OtherReadings.tsx";

// Structural subset of video's CaptionToken, so this folder doesn't
// import from a feature folder.
export type WordPopupToken = {
  text: string;
  vocab_id: string | null;
  cedict?: { pinyin: string; english: string[] };
};

type Props = {
  token: WordPopupToken;
  onClose?: () => void;
  // Open straight into the sentence list (flashcard entry point).
  initialView?: "word" | "sentences";
};

export function WordPopup({ token: tokenProp, onClose, initialView }: Props) {
  const vocab = useVocab();
  // Local view state: sentence list, mixed-up words, or a word tapped
  // inside either.
  // Reset whenever the caller passes a different token.
  const [base, setBase] = useState(tokenProp);
  const [view, setView] = useState<"word" | "sentences" | "similar">(
    initialView ?? "word",
  );
  const [override, setOverride] = useState<WordPopupToken | null>(null);
  if (base !== tokenProp) {
    setBase(tokenProp);
    setView(initialView ?? "word");
    setOverride(null);
  }
  const token = override ?? tokenProp;
  const onSentenceTokenTap = (word: string) => {
    const hit = vocab.find((x) => x.simplified === word);
    setOverride({ text: word, vocab_id: hit?.id ?? null });
    setView("word");
  };
  const v = token.vocab_id
    ? (vocab.find((x) => x.id === token.vocab_id) ?? null)
    : null;
  const { entry } = useEnrichmentEntry(v?.id);

  const pinyin = v?.pinyin ?? token.cedict?.pinyin;
  const english = v?.english ?? token.cedict?.english ?? [];
  const meta = v ? vocabMeta(v) : token.cedict ? "CEDICT" : "No dictionary entry";

  return (
    <div className="rise pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-3 sm:bottom-4">
      <div
        onClick={onClose}
        className="pointer-events-auto w-full max-w-md cursor-pointer space-y-3 rounded-lg border border-border bg-surface/95 p-4 shadow-md backdrop-blur"
      >
        {view === "sentences" && v ? (
          <SentenceListPanel
            word={v.simplified}
            onBack={() => setView("word")}
            onTokenTap={onSentenceTokenTap}
          />
        ) : view === "similar" && v ? (
          <SimilarWordsPanel
            word={v.simplified}
            onBack={() => setView("word")}
            onWordTap={onSentenceTokenTap}
          />
        ) : (
          <>
            <WordHeader
              text={token.text}
              pinyin={pinyin}
              pos={v?.pos}
              meta={meta}
              size="md"
            />
            <WordGlosses english={english} size="md" />
            <OtherReadings word={token.text} size="md" />
            {v && <CardActions id={v.id} />}
            {v && (
              <BreakdownWithDrillDown
                word={v.simplified}
                breakdown={entry?.breakdown ?? null}
              />
            )}
            {v && (
              <SimilarWordsEntry
                word={v.simplified}
                onOpen={() => setView("similar")}
              />
            )}
            {v && (
              <SentencesEntry
                word={v.simplified}
                onOpen={() => setView("sentences")}
              />
            )}
            {v && <WordStats id={v.id} />}
          </>
        )}
      </div>
    </div>
  );
}
