import { Link, useLocation, useParams } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { useEnrichmentEntry } from "../data/useEnrichment.ts";
import { BreakdownWithDrillDown } from "../breakdown-drilldown/BreakdownWithDrillDown.tsx";
import { ExamplePanel } from "../ui/ExamplePanel.tsx";
import { CardActions } from "../ui/CardActions.tsx";
import { PosBadge } from "../ui/PosBadge.tsx";
import { SpeakButton } from "../speech/SpeakButton.tsx";

export function WordDetail() {
  const { id } = useParams();
  const vocab = useVocab();
  const { entry, reloading } = useEnrichmentEntry(id);
  const location = useLocation();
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
      <div>
        <div className="flex items-center gap-3">
          <div className="zh text-6xl text-text">{v.simplified}</div>
          <SpeakButton text={v.simplified} size="lg" />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-display text-xl text-text-muted">{v.pinyin}</span>
          {v.pos ? <PosBadge pos={v.pos} /> : null}
        </div>
        <div className="mt-1 text-xs text-text-dim">
          HSK {v.hsk_level}
          {v.section ? ` · ${v.section}` : ""}
          {reloading ? " · syncing…" : ""}
        </div>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-text">
        {v.english.map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
      <CardActions id={v.id} />
      <BreakdownWithDrillDown
        word={v.simplified}
        breakdown={entry?.breakdown ?? null}
      />
      <ExamplePanel wordId={v.id} />
    </div>
  );
}
