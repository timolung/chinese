// Grammar points of one HSK level, by kind; selecting one shows how to use it
// and its sentences ranked by comprehensibility.

import { Chip } from "../ui/Chip.tsx";
import { useSavedChoice } from "../ui/useSavedChoice.ts";
import type { Corpus } from "./corpusStore.ts";
import { SentenceList } from "./SentenceList.tsx";
import { grammarSentences, useGrammarPoints } from "./useGrammarPoints.ts";

const LEVELS = [1, 2, 3, 4, 5, 6, 7];
const levelName = (level: number) => `HSK ${level === 7 ? "7–9" : level}`;

type Props = {
  corpus: Corpus;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onTokenTap: (word: string) => void;
};

export function GrammarBrowser({ corpus, selected, onSelect, onTokenTap }: Props) {
  const points = useGrammarPoints();
  const [level, setLevel] = useSavedChoice("grammar.level", 3, (l) =>
    LEVELS.includes(l),
  );
  if (!points) return <p className="text-sm text-text-dim">Loading…</p>;

  const point = selected ? points.find((p) => p.id === selected) : undefined;
  if (point) {
    const sentences = grammarSentences(point, corpus);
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
            {levelName(point.level)} · {point.cat_en} · {sentences.length}{" "}
            {sentences.length === 1 ? "sentence" : "sentences"}
          </p>
        </div>
        {point.note ? (
          <p className="rounded-md border border-border bg-surface-raised p-4 text-sm leading-relaxed text-text">
            {point.note}
          </p>
        ) : null}
        {sentences.length > 0 ? (
          <div className="rounded-lg border border-border bg-surface px-4">
            <SentenceList
              sentences={sentences}
              srcRef={corpus.srcRef}
              target={null}
              onTokenTap={onTokenTap}
            />
          </div>
        ) : null}
      </div>
    );
  }

  const shown = points.filter((p) => p.level === level);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-1.5">
        {LEVELS.map((l) => (
          <Chip
            key={l}
            label={levelName(l)}
            active={l === level}
            onClick={() => setLevel(l)}
          />
        ))}
      </div>
      {[...new Set(shown.map((p) => p.cat_en))].map((kind) => (
        <section key={kind} className="space-y-2">
          <h2 className="text-sm font-medium text-text-muted">{kind}</h2>
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {shown
              .filter((p) => p.cat_en === kind)
              .map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(p.id)}
                    data-tap="tint"
                    className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-raised"
                  >
                    <span className="min-w-0 text-sm text-text">{p.label}</span>
                    <span className="shrink-0 text-xs text-text-dim">
                      {grammarSentences(p, corpus).length || ""}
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
