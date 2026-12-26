import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { StoryIndexEntry } from "./types.ts";

type Props = {
  entry: StoryIndexEntry;
  read: boolean;
  badge?: ReactNode;
};

export function StoryCard({ entry, read, badge }: Props) {
  return (
    <Link
      to={`/stories/${entry.id}`}
      data-tap="drop"
      data-sound="open"
      className="group flex items-start gap-3 rounded-lg border border-border bg-surface p-3 transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent-border hover:shadow-md active:translate-y-0"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-display text-base font-medium transition-colors group-hover:text-accent">
            {entry.title_zh}
          </span>
          {read ? (
            <span className="shrink-0 rounded-sm border border-accent-border bg-accent-bg px-1.5 py-0.5 text-[10px] text-accent-soft">
              read
            </span>
          ) : null}
        </div>
        {entry.title_en ? (
          <div className="truncate text-xs text-text-muted">
            {entry.title_en}
          </div>
        ) : null}
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-text-dim">
          <span className="rounded-sm bg-surface-raised px-1.5 py-0.5 text-text-muted">
            HSK {entry.hsk_level === 7 ? "7+" : entry.hsk_level}
          </span>
          {badge}
          <span>{entry.word_count} words</span>
          <span>· {Math.round(entry.out_of_level_pct * 100)}% out-of-level</span>
          {entry.section !== "stories" ? (
            <span className="rounded-sm bg-surface-raised/60 px-1.5 py-0.5">
              {entry.section}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
