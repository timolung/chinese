// One word of the HSK list in the Dictionary, with star and "known".

import { Link } from "react-router-dom";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { updateProgress } from "../data/useProgress.ts";
import { toggleStarred } from "../review/sm2.ts";
import { toggleKnown } from "../review/toggleKnown.ts";
import { autoSpeak } from "../speech/autoSpeak.ts";

export function WordRow({
  word: v,
  progress: p,
  search,
}: {
  word: Vocab;
  progress: ProgressRow | null;
  search: string; // to come back to
}) {
  return (
    <li className="px-3 py-3 sm:px-4">
      <div className="flex items-baseline justify-between gap-2">
        <Link
          to={`/word/${v.id}`}
          state={{ fromLibrarySearch: search }}
          onClick={() => autoSpeak("library", v.simplified)}
          data-tap="tint"
          className="flex min-w-0 flex-1 items-baseline gap-2"
        >
          <span className="zh text-2xl text-text">{v.simplified}</span>
          <span className="truncate text-sm text-text-muted">{v.pinyin}</span>
        </Link>
        <RowActions id={v.id} progress={p} />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-muted">
        <span className="truncate">{v.english[0]}</span>
        <span className="rounded-sm bg-surface-raised px-1.5 py-0.5">HSK {v.hsk_level}</span>
        <span className="rounded-sm bg-surface-raised px-1.5 py-0.5">{v.section ?? "—"}</span>
        <StatusBadge status={p?.status ?? "new"} />
      </div>
    </li>
  );
}

function StatusBadge({
  status,
}: {
  status: "new" | "learning" | "learned";
}) {
  const cls =
    status === "learned"
      ? "bg-accent-bg text-accent-soft"
      : status === "learning"
        ? "bg-surface-raised text-highlight"
        : "bg-surface-raised text-text-muted";
  return <span className={`rounded-sm px-1.5 py-0.5 ${cls}`}>{status}</span>;
}

function RowActions({
  id,
  progress,
}: {
  id: string;
  progress: ProgressRow | null;
}) {
  const starred = progress?.starred ?? false;
  const isLearned = progress?.status === "learned";
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        aria-label={starred ? "Unstar" : "Star"}
        aria-pressed={starred}
        onClick={() =>
          updateProgress(id, (prev) => toggleStarred(prev, id))
        }
        className={
          "rounded-sm px-2 py-1 text-lg transition-colors " +
          (starred ? "text-mark" : "text-text-dim")
        }
      >
        {starred ? "★" : "☆"}
      </button>
      <button
        aria-label={isLearned ? "Mark not known" : "Mark known"}
        aria-pressed={isLearned}
        onClick={() => toggleKnown(id)}
        className={
          "rounded-sm px-2 py-1 text-lg transition-colors " +
          (isLearned ? "text-accent" : "text-text-dim")
        }
      >
        {isLearned ? "☑" : "☐"}
      </button>
    </div>
  );
}
