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

  function goto(n: number) {
    const next = new URLSearchParams(sp);
    if (n <= 1) next.delete("p");
    else next.set("p", String(n));
    setSp(next);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <header className="flex items-baseline justify-between gap-3">
        <Link
          to="/"
          className="text-sm text-neutral-400 hover:text-neutral-200"
        >
          ← Home
        </Link>
        <span className="text-xs text-neutral-500 tabular-nums">
          {items.length.toLocaleString()} total
        </span>
      </header>

      <h1 className="text-2xl font-semibold">{BUCKET_LABELS[bucket]}</h1>

      <ul className="divide-y divide-neutral-900 overflow-hidden rounded-lg border border-neutral-800">
        {rows.length === 0 ? (
          <li className="px-4 py-8 text-center text-sm text-neutral-500">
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
                  className="flex items-baseline justify-between gap-3 px-3 py-3 hover:bg-neutral-900 sm:px-4"
                >
                  <div className="flex min-w-0 flex-1 items-baseline gap-2">
                    <span className="zh text-2xl">{v.simplified}</span>
                    <span className="truncate text-sm text-neutral-400">
                      {v.pinyin}
                    </span>
                    <span className="truncate text-xs text-neutral-500">
                      {v.english[0]}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-neutral-400">
                    <span className="rounded bg-neutral-800 px-1.5 py-0.5">
                      HSK {v.hsk_level}
                    </span>
                    {sLabel ? (
                      <span className="rounded bg-neutral-800 px-1.5 py-0.5">
                        {sLabel}
                      </span>
                    ) : null}
                    {p?.starred ? (
                      <span className="text-amber-300">★</span>
                    ) : null}
                  </div>
                </Link>
              </li>
            );
          })
        )}
      </ul>

      {totalPages > 1 ? (
        <nav className="flex items-center justify-between text-sm text-neutral-300">
          <button
            onClick={() => goto(page - 1)}
            disabled={page <= 1}
            className="rounded border border-neutral-800 bg-neutral-900 px-3 py-1.5 disabled:opacity-40"
          >
            ← Prev
          </button>
          <span className="text-xs text-neutral-500 tabular-nums">
            Page {page} / {totalPages}
          </span>
          <button
            onClick={() => goto(page + 1)}
            disabled={page >= totalPages}
            className="rounded border border-neutral-800 bg-neutral-900 px-3 py-1.5 disabled:opacity-40"
          >
            Next →
          </button>
        </nav>
      ) : null}
    </div>
  );
}
