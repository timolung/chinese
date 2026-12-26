// End-of-session recap: one row per reviewed word, showing its final
// rating. Tapping a row opens the WordPopup so the learner can skim
// meaning / breakdown without navigating away from the summary.

import { useMemo, useState, useCallback } from "react";
import type { Vocab } from "../data/types.ts";
import type { RatingEvent } from "./session.ts";
import type { Rating } from "./sm2.ts";
import type { CaptionToken } from "../video/types.ts";
import { WordPopup } from "../word-card/WordPopup.tsx";

type Row = {
  id: string;
  vocab: Vocab;
  finalRating: Rating;
  attempts: number;
};

const RATING_STYLE: Record<Rating, string> = {
  again:
    "border-[var(--warn)]/50 bg-[var(--warn)]/15 text-[var(--warn)]",
  hard: "border-[var(--highlight)]/50 bg-[var(--highlight)]/15 text-[var(--highlight)]",
  good: "border-[var(--accent)]/50 bg-[var(--accent)]/15 text-[var(--accent)]",
  easy: "border-[var(--info)]/50 bg-[var(--info)]/15 text-[var(--info)]",
};

// Higher = harder. Used to sort the recap hardest-first.
const RATING_SEVERITY: Record<Rating, number> = {
  again: 3,
  hard: 2,
  good: 1,
  easy: 0,
};

const RATING_LABEL: Record<Rating, string> = {
  again: "Again",
  hard: "Hard",
  good: "Good",
  easy: "Easy",
};

export function SessionRecap({
  log,
  vocabById,
}: {
  log: RatingEvent[];
  vocabById: Record<string, Vocab>;
}) {
  const rows = useMemo<Row[]>(() => {
    const first = new Map<string, number>();
    const attempts = new Map<string, number>();
    const final = new Map<string, Rating>();
    const fails = new Map<string, number>();
    const worst = new Map<string, number>();
    log.forEach((e, i) => {
      if (!first.has(e.id)) first.set(e.id, i);
      attempts.set(e.id, (attempts.get(e.id) ?? 0) + 1);
      final.set(e.id, e.rating);
      if (e.rating === "again") fails.set(e.id, (fails.get(e.id) ?? 0) + 1);
      worst.set(
        e.id,
        Math.max(worst.get(e.id) ?? 0, RATING_SEVERITY[e.rating]),
      );
    });
    // Hardest first: most "again"s, then worst rating, then final
    // rating, then original order.
    return Array.from(first.entries())
      .sort(
        ([a, ai], [b, bi]) =>
          (fails.get(b) ?? 0) - (fails.get(a) ?? 0) ||
          worst.get(b)! - worst.get(a)! ||
          RATING_SEVERITY[final.get(b)!] - RATING_SEVERITY[final.get(a)!] ||
          ai - bi,
      )
      .map(([id]) => {
        const v = vocabById[id];
        if (!v) return null;
        return {
          id,
          vocab: v,
          finalRating: final.get(id)!,
          attempts: attempts.get(id) ?? 1,
        };
      })
      .filter((r): r is Row => r !== null);
  }, [log, vocabById]);

  const [popupToken, setPopupToken] = useState<CaptionToken | null>(null);
  const closePopup = useCallback(() => setPopupToken(null), []);
  const onRowTap = useCallback((row: Row) => {
    const token: CaptionToken = {
      text: row.vocab.simplified,
      vocab_id: row.id,
    };
    setPopupToken((prev) => (prev && prev.vocab_id === token.vocab_id ? null : token));
  }, []);

  if (rows.length === 0) return null;

  return (
    <section className="space-y-2">
      <h2 className="text-sm font-medium text-text-muted">
        Words you reviewed
      </h2>
      <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
        {rows.map((r) => (
          <RecapRow key={r.id} row={r} onTap={onRowTap} />
        ))}
      </ul>
      {popupToken ? (
        <>
          <div
            onClick={closePopup}
            className="dim fixed inset-0 z-40 bg-black/40"
          />
          <WordPopup token={popupToken} onClose={closePopup} />
        </>
      ) : null}
    </section>
  );
}

function RecapRow({ row, onTap }: { row: Row; onTap: (r: Row) => void }) {
  const { vocab, finalRating, attempts } = row;
  return (
    <li>
      <button
        type="button"
        onClick={() => onTap(row)}
        data-tap="tint"
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-raised"
      >
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="zh text-xl font-medium">{vocab.simplified}</span>
            <span className="font-display text-xs text-text-dim">
              {vocab.pinyin}
            </span>
          </div>
          {vocab.english.length > 0 ? (
            <p className="truncate text-sm text-text-muted">
              {vocab.english.join("; ")}
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span
            className={
              "rounded-full border px-2 py-0.5 text-xs font-medium " +
              RATING_STYLE[finalRating]
            }
          >
            {RATING_LABEL[finalRating]}
          </span>
          {attempts > 1 ? (
            <span className="text-[10px] text-text-dim">
              {attempts} tries
            </span>
          ) : null}
        </div>
      </button>
    </li>
  );
}
