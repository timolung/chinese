// Grammar points grouped by HSK level; selecting one lists its sentences
// ranked by comprehensibility.

import grammarJson from "../../data/grammar-points.json";
import type { Corpus } from "./corpusStore.ts";
import { SentenceList } from "./SentenceList.tsx";
import type { GrammarPoint } from "./types.ts";

const points = grammarJson as GrammarPoint[];
const levels = [...new Set(points.map((p) => p.level))].sort((a, b) => a - b);

type Props = {
  corpus: Corpus;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onTokenTap: (word: string) => void;
};

export function GrammarBrowser({ corpus, selected, onSelect, onTokenTap }: Props) {
  const point = selected ? points.find((p) => p.id === selected) : undefined;

  if (point) {
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="text-sm text-text-muted hover:text-accent"
        >
          ← All grammar points
        </button>
        <div>
          <h2 className="text-lg font-medium text-text">{point.label}</h2>
          <p className="zh text-sm text-text-muted">{point.label_zh}</p>
          <p className="text-xs text-text-dim">
            HSK {point.level} · {point.cat_en} · {point.count} sentences
          </p>
        </div>
        <div className="rounded-lg border border-border bg-surface px-4">
          <SentenceList
            sentences={corpus.byGrammar.get(point.id) ?? []}
            srcRef={corpus.srcRef}
            target={null}
            onTokenTap={onTokenTap}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {levels.map((lvl) => (
        <section key={lvl} className="space-y-2">
          <h2 className="text-sm font-medium text-text-muted">HSK {lvl}</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {points
              .filter((p) => p.level === lvl)
              .map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(p.id)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-raised"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-text">
                        {p.label}
                      </span>
                      <span className="block truncate text-xs text-text-dim">
                        {p.cat_en}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-text-dim">
                      {p.count}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
