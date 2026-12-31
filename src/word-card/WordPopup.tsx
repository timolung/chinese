// Bottom-sheet word card shown when tapping a word in video, feed,
// stories, story summary, or the review recap.

import { useState } from "react";
import { useVocab } from "../data/useVocab.ts";
import { useEnrichmentEntry } from "../data/useEnrichment.ts";
import { CardActions } from "../ui/CardActions.tsx";
import { BottomSheet } from "../ui/BottomSheet.tsx";
import { WordHeader } from "../ui/WordHeader.tsx";
import { vocabMeta } from "../ui/vocabMeta.ts";
import { BreakdownWithDrillDown } from "../breakdown-drilldown/BreakdownWithDrillDown.tsx";
import { GrammarEntryRow, GrammarPanel } from "../sentences/GrammarOfWord.tsx";
import { SentencesEntry } from "../sentences/SentencesEntry.tsx";
import { SimilarWordsEntry } from "../similar-words/SimilarWordsEntry.tsx";
import { SimilarWordsPanel } from "../similar-words/SimilarWordsPanel.tsx";
import { WordStats } from "../ui/WordStats.tsx";
import { SentenceListPanel } from "../sentences/SentenceListPanel.tsx";
import { OtherReadings } from "./OtherReadings.tsx";
import { Meanings } from "./Meanings.tsx";
import { MeaningsTag } from "./MeaningsTag.tsx";
import { ReadingsTag } from "./ReadingsTag.tsx";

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
  dismissOnContentTap?: boolean;
  // Open straight into its sentences or grammar (flashcard entry points).
  initialView?: "word" | "sentences" | "grammar";
};

export function WordPopup({ token, onClose, initialView, dismissOnContentTap }: Props) {
  const vocab = useVocab();
  // Reset whenever the caller passes a different token.
  const [base, setBase] = useState(token);
  const [view, setView] = useState<"word" | "sentences" | "similar" | "grammar">(
    initialView ?? "word",
  );
  const [child, setChild] = useState<WordPopupToken | null>(null);
  if (base !== token) {
    setBase(token);
    setView(initialView ?? "word");
    setChild(null);
  }
  const openWord = (word: string) => {
    const hit = vocab.find((x) => x.simplified === word);
    setChild({ text: word, vocab_id: hit?.id ?? null });
  };
  const v = token.vocab_id
    ? (vocab.find((x) => x.id === token.vocab_id) ?? null)
    : null;
  const { entry } = useEnrichmentEntry(v?.id);

  const pinyin = v?.pinyin ?? token.cedict?.pinyin;
  const english = v?.english ?? token.cedict?.english ?? [];
  const meta = v ? vocabMeta(v) : token.cedict ? "CEDICT" : "No dictionary entry";

  const sheet = (
    <BottomSheet
      label="Word definition"
      onClose={onClose}
      dismissOnContentTap={dismissOnContentTap && view === "word"}
    >
      <div className="space-y-3">
        {view === "sentences" && v ? (
          <SentenceListPanel
            word={v.simplified}
            onBack={() => setView("word")}
            onTokenTap={openWord}
          />
        ) : view === "grammar" && v ? (
          <GrammarPanel
            word={v.simplified}
            onBack={() => setView("word")}
            onTokenTap={openWord}
          />
        ) : view === "similar" && v ? (
          <SimilarWordsPanel
            word={v.simplified}
            onBack={() => setView("word")}
            onWordTap={openWord}
          />
        ) : (
          <>
            <WordHeader
              text={token.text}
              pinyin={pinyin}
              pos={v?.pos}
              tags={<><ReadingsTag word={token.text} /><MeaningsTag word={token.text} /></>}
              meta={meta}
              size="md"
            />
            <Meanings word={token.text} english={english} size="md" />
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
            {v && <GrammarEntryRow word={v.simplified} onOpen={() => setView("grammar")} />}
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
    </BottomSheet>
  );

  return (
    <>
      {sheet}
      {child ? (
        <WordPopup
          token={child}
          onClose={() => setChild(null)}
          dismissOnContentTap={view === "sentences" || view === "grammar"}
        />
      ) : null}
    </>
  );
}
