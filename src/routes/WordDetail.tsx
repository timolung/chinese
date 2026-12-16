import { Link, useParams } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { useEnrichmentEntry } from "../data/useEnrichment.ts";
import { BreakdownWithDrillDown } from "../breakdown-drilldown/BreakdownWithDrillDown.tsx";
import { ExamplePanel } from "../ui/ExamplePanel.tsx";
import { CardActions } from "../ui/CardActions.tsx";

export function WordDetail() {
  const { id } = useParams();
  const vocab = useVocab();
  const { entry, reloading } = useEnrichmentEntry(id);
  const v = vocab.find((x) => x.id === id);
  if (!v) {
    return (
      <div className="space-y-2">
        <p className="text-neutral-400">Not found.</p>
        <Link to="/library" className="text-sm underline">
          Back to library
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <Link to="/library" className="text-sm text-neutral-400 hover:underline">
        ← Library
      </Link>
      <div>
        <div className="zh text-6xl">{v.simplified}</div>
        <div className="mt-2 text-lg text-neutral-300">{v.pinyin}</div>
        <div className="mt-1 text-xs text-neutral-500">
          HSK {v.hsk_level}
          {v.section ? ` · ${v.section}` : ""}
          {reloading ? " · syncing…" : ""}
        </div>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-neutral-200">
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
