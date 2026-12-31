// Everything shown under a flashcard once it is revealed.

import type { Vocab } from "../data/types.ts";
import { useEnrichment } from "../data/useEnrichment.ts";
import { BreakdownWithDrillDown } from "../breakdown-drilldown/BreakdownWithDrillDown.tsx";
import { ExampleWithPopup } from "../word-card/ExampleWithPopup.tsx";
import { OtherReadings } from "../word-card/OtherReadings.tsx";
import { GrammarButton } from "../word-card/GrammarButton.tsx";
import { Meanings } from "../word-card/Meanings.tsx";
import { MeaningsTag } from "../word-card/MeaningsTag.tsx";
import { ReadingsTag } from "../word-card/ReadingsTag.tsx";
import { SentencesButton } from "../word-card/SentencesButton.tsx";
import { SimilarWordsWithPopup } from "../word-card/SimilarWordsWithPopup.tsx";
import { CardActions } from "../ui/CardActions.tsx";
import { WordHeader } from "../ui/WordHeader.tsx";
import { WordStats } from "../ui/WordStats.tsx";
import { vocabMeta } from "../ui/vocabMeta.ts";

export function CardDetail({ card }: { card: Vocab }) {
  const { data: enrichment } = useEnrichment();
  return (
    <div className="mt-4 space-y-4 pb-4">
      <WordHeader
        text={card.simplified}
        pinyin={card.pinyin}
        pos={card.pos}
        tags={<><ReadingsTag word={card.simplified} /><MeaningsTag word={card.simplified} /></>}
        meta={vocabMeta(card)}
        size="lg"
        showGlyph={false}
      />
      <Meanings word={card.simplified} english={card.english} size="lg" />
      <OtherReadings word={card.simplified} />
      <CardActions id={card.id} />
      <BreakdownWithDrillDown
        word={card.simplified}
        breakdown={enrichment[card.id]?.breakdown ?? null}
      />
      <SimilarWordsWithPopup
        key={`similar-${card.id}`}
        word={card.simplified}
      />
      <ExampleWithPopup key={`example-${card.id}`} wordId={card.id} />
      <GrammarButton key={`grammar-${card.id}`} id={card.id} word={card.simplified} />
      <SentencesButton
        key={`sentences-${card.id}`}
        id={card.id}
        word={card.simplified}
      />
      <WordStats id={card.id} />
    </div>
  );
}
