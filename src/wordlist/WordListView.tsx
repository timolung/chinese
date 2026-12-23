// Stripped-down paginated list for the Home tile drilldown. Separate
// from Library so this page can render without the shared Layout
// (no nav bar). 50 items per page; current page in the ?p= query so
// back-button / deep-links work.

import { Link, useSearchParams } from "react-router-dom";
import type { Progress, Vocab } from "../data/types.ts";
import type { Bucket } from "./queries.ts";
import { BUCKET_LABELS } from "./queries.ts";

const PAGE_SIZE = 50;

type Props = {
  bucket: Bucket;
  items: Vocab[];
  progress: Progress;
};

function statusLabel(p: Progress[string] | undefined): string | null {
  if (!p) return null;
  if (p.status === "learned") return "learned";
  if (p.status === "learning") return "learning";
  return null;
}

export function WordListView({ bucket, items, progress }: Props) {
  const [sp, setSp] = useSearchParams();
  const rawPage = Math.max(1, Number(sp.get("p") ?? "1") || 1);
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const page = Math.min(rawPage, totalPages);
  const start = (page - 1) * PAGE_SIZE;
  const rows = items.slice(start, start + PAGE_SIZE);
  // Where the list was opened from (?from=profile), so "back" returns
  // there; carried through paging and the word-detail round trip.
  const from = sp.get("from") === "profile" ? "profile" : null;
  const listQs = new URLSearchParams();
  if (page > 1) listQs.set("p", String(page));
  if (from) listQs.set("from", from);
  const qs = listQs.toString();
  const backHref = `/words/${bucket}${qs ? `?${qs}` : ""}`;
  const backLabel = BUCKET_LABELS[bucket];

  function goto(n: number) {
    const next = new URLSearchParams(sp);
    if (n <= 1) next.delete("p");
    else next.set("p", String(n));
    setSp(next);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <header className="flex items-baseline justify-between gap-3">
        <Link to={from ? "/profile" : "/review"} className="text-sm text-text-muted">
          ← {from ? "Profile" : "Learn"}
        </Link>
        <span className="text-xs text-text-dim tabular-nums">
          {items.length.toLocaleString()} total
        </span>
      </header>

      <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
        {BUCKET_LABELS[bucket]}
      </h1>

      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
        {rows.length === 0 ? (
          <li className="px-4 py-8 text-center text-sm text-text-dim">
            Nothing here yet.
          </li>
        ) : (
          rows.map((v) => {
            const p = progress[v.id];
            const sLabel = statusLabel(p);
            return (
              <li key={v.id}>
                <Link
                  to={`/word/${v.id}`}
                  state={{ back: { href: backHref, label: backLabel } }}
                  className="flex items-baseline justify-between gap-3 px-3 py-3 active:bg-surface-raised sm:px-4"
                >
                  <div className="flex min-w-0 flex-1 items-baseline gap-2">
                    <span className="zh text-2xl text-text">{v.simplified}</span>
                    <span className="truncate text-sm text-text-muted">
                      {v.pinyin}
                    </span>
                    <span className="truncate text-xs text-text-dim">
                      {v.english[0]}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-text-muted">
                    <span className="rounded-sm bg-surface-raised px-1.5 py-0.5">
                      HSK {v.hsk_level}
                    </span>
                    {sLabel ? (
                      <span className="rounded-sm bg-surface-raised px-1.5 py-0.5">
                        {sLabel}
                      </span>
                    ) : null}
                    {p?.starred ? (
                      <span className="text-highlight">★</span>
                    ) : null}
                  </div>
                </Link>
              </li>
            );
          })
        )}
      </ul>

      {totalPages > 1 ? (
        <nav className="flex items-center justify-between text-sm text-text">
          <button
            onClick={() => goto(page - 1)}
            disabled={page <= 1}
            className="rounded-sm border border-border bg-surface px-3 py-1.5 disabled:opacity-40"
          >
            ← Prev
          </button>
          <span className="text-xs text-text-dim tabular-nums">
            Page {page} / {totalPages}
          </span>
          <button
            onClick={() => goto(page + 1)}
            disabled={page >= totalPages}
            className="rounded-sm border border-border bg-surface px-3 py-1.5 disabled:opacity-40"
          >
            Next →
          </button>
        </nav>
      ) : null}
    </div>
  );
}
