import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useVocab, wordId } from "../data/useVocab.ts";
import { useEnrichmentEntry } from "../data/useEnrichment.ts";
import { BreakdownWithDrillDown } from "../breakdown-drilldown/BreakdownWithDrillDown.tsx";
import { ExamplePanel } from "../ui/ExamplePanel.tsx";
import { CardActions } from "../ui/CardActions.tsx";
import { BackLink } from "../ui/BackLink.tsx";
import { Meanings } from "../word-card/Meanings.tsx";
import { MeaningsTag } from "../word-card/MeaningsTag.tsx";
import { ReadingsTag } from "../word-card/ReadingsTag.tsx";
import { WordHeader } from "../ui/WordHeader.tsx";
import { vocabMeta } from "../ui/vocabMeta.ts";
import { WordSentences } from "../sentences/WordSentences.tsx";
import { OtherReadings } from "../word-card/OtherReadings.tsx";
import { SimilarWordsWithPopup } from "../word-card/SimilarWordsWithPopup.tsx";

export function WordDetail() {
  const id = wordId(useParams().id ?? "");
  const vocab = useVocab();
  const { entry, reloading } = useEnrichmentEntry(id);
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as
    | {
        fromLibrarySearch?: string;
        back?: { href: string; label: string };
      }
    | null;
  const fromLibrarySearch = state?.fromLibrarySearch ?? "";
  const back = state?.back;
  const backHref = back
    ? back.href
    : fromLibrarySearch
      ? `/library?${fromLibrarySearch}`
      : "/library";
  const backLabel = back ? back.label : "Dictionary";
  const v = vocab.find((x) => x.id === id);
  if (!v) {
    return (
      <div className="space-y-2">
        <p className="text-text-muted">Not found.</p>
        <BackLink to={backHref} label={backLabel} />
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <BackLink to={backHref} label={backLabel} />
      <WordHeader
        text={v.simplified}
        pinyin={v.pinyin}
        pos={v.pos}
        tags={<><ReadingsTag word={v.simplified} /><MeaningsTag word={v.simplified} /></>}
        meta={vocabMeta(v) + (reloading ? " · syncing…" : "")}
        size="lg"
      />
      <Meanings word={v.simplified} english={v.english} size="lg" />
      <OtherReadings word={v.simplified} />
      <CardActions id={v.id} />
      <BreakdownWithDrillDown
        word={v.simplified}
        breakdown={entry?.breakdown ?? null}
      />
      <SimilarWordsWithPopup key={`similar-${v.id}`} word={v.simplified} />
      <ExamplePanel
        wordId={v.id}
        onTokenTap={(w) => {
          const hit = vocab.find((x) => x.simplified === w);
          if (hit) navigate(`/word/${hit.id}`, { state: location.state });
        }}
      />
      <WordSentences
        key={v.id}
        word={v.simplified}
        onTokenTap={(w) => {
          const hit = vocab.find((x) => x.simplified === w);
          if (hit) navigate(`/word/${hit.id}`, { state: location.state });
        }}
      />
    </div>
  );
}
