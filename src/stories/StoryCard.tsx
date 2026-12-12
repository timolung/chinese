import { Link } from "react-router-dom";
import type { StoryIndexEntry } from "./types.ts";

type Props = {
  entry: StoryIndexEntry;
  read: boolean;
};

export function StoryCard({ entry, read }: Props) {
  return (
    <Link
      to={`/stories/${entry.id}`}
      className="flex items-start gap-3 rounded-lg border border-neutral-800 bg-neutral-900 p-3 transition hover:border-neutral-700"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-medium">{entry.title_zh}</span>
          {read ? (
            <span className="shrink-0 rounded bg-emerald-900/50 px-1.5 py-0.5 text-[10px] text-emerald-200">
              read
            </span>
          ) : null}
        </div>
        {entry.title_en ? (
          <div className="truncate text-xs text-neutral-400">
            {entry.title_en}
          </div>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-500">
          <span className="rounded bg-neutral-800 px-1.5 py-0.5">
            HSK {entry.hsk_level}
          </span>
          <span>{entry.word_count} words</span>
          <span>· {Math.round(entry.out_of_level_pct * 100)}% out-of-level</span>
          {entry.section !== "stories" ? (
            <span className="rounded bg-neutral-800/70 px-1.5 py-0.5">
              {entry.section}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
