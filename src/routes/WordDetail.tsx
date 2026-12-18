import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { useEnrichmentEntry } from "../data/useEnrichment.ts";
import { BreakdownWithDrillDown } from "../breakdown-drilldown/BreakdownWithDrillDown.tsx";
import { ExamplePanel } from "../ui/ExamplePanel.tsx";
import { CardActions } from "../ui/CardActions.tsx";
import { WordHeader } from "../ui/WordHeader.tsx";
import { WordGlosses } from "../ui/WordGlosses.tsx";
import { vocabMeta } from "../ui/vocabMeta.ts";
import { WordSentences } from "../sentences/WordSentences.tsx";

export function WordDetail() {
  const { id } = useParams();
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
  const backLabel = back ? back.label : "Library";
  const v = vocab.find((x) => x.id === id);
  if (!v) {
    return (
      <div className="space-y-2">
        <p className="text-text-muted">Not found.</p>
        <Link to={backHref} className="text-sm text-accent underline">
          Back to {backLabel.toLowerCase()}
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <Link
        to={backHref}
        className="-mx-2 inline-block rounded-sm px-2 py-1 text-sm text-text-muted"
      >
        ← {backLabel}
      </Link>
      <WordHeader
        text={v.simplified}
        pinyin={v.pinyin}
        pos={v.pos}
        meta={vocabMeta(v) + (reloading ? " · syncing…" : "")}
        size="lg"
      />
      <WordGlosses english={v.english} size="lg" />
      <CardActions id={v.id} />
      <BreakdownWithDrillDown
        word={v.simplified}
        breakdown={entry?.breakdown ?? null}
      />
      <ExamplePanel wordId={v.id} />
      <WordSentences
        key={v.id}
        word={v.simplified}
        onTokenTap={(w) => {
          const hit = vocab.find((x) => x.simplified === w);
          // Keep the original back target when hopping between words.
          if (hit) navigate(`/word/${hit.id}`, { state: location.state });
        }}
      />
    </div>
  );
}
