// Browse all vocab with combinable AND-filters, pagination, and
// per-row quick-mark actions (star, "known", "reset"). Filter state
// is mirrored to the URL search params so filter combos are linkable.

import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { updateProgress, useProgress } from "../data/useProgress.ts";
import { markLearned, resetToNew, toggleStarred } from "../review/sm2.ts";
import { Chip } from "../ui/Chip.tsx";
import sectionsJson from "../../data/sections.json";
import type { ProgressRow } from "../data/types.ts";

type SectionsDoc = { sections: string[] };

const PAGE_SIZE = 50;

type ParsedParams = {
  hsk: Set<1 | 2 | 3>;
  status: Set<"new" | "learning" | "learned">;
  starred: "any" | "yes" | "no";
  section: string | "all";
  page: number;
};

function parseParams(sp: URLSearchParams): ParsedParams {
  const hsk = new Set<1 | 2 | 3>();
  for (const v of sp.get("hsk")?.split(",") ?? []) {
    const n = Number(v);
    if (n === 1 || n === 2 || n === 3) hsk.add(n);
  }
  const status = new Set<"new" | "learning" | "learned">();
  for (const v of sp.get("status")?.split(",") ?? []) {
    if (v === "new" || v === "learning" || v === "learned") status.add(v);
  }
  const starredRaw = sp.get("starred");
  const starred: ParsedParams["starred"] =
    starredRaw === "yes" || starredRaw === "no" ? starredRaw : "any";
  const section = sp.get("section") ?? "all";
  const page = Math.max(1, Number(sp.get("page") ?? "1") || 1);
  return { hsk, status, starred, section, page };
}

function writeParams(sp: URLSearchParams, p: ParsedParams): URLSearchParams {
  const next = new URLSearchParams(sp);
  if (p.hsk.size) next.set("hsk", [...p.hsk].sort().join(","));
  else next.delete("hsk");
  if (p.status.size) next.set("status", [...p.status].sort().join(","));
  else next.delete("status");
  if (p.starred !== "any") next.set("starred", p.starred);
  else next.delete("starred");
  if (p.section !== "all") next.set("section", p.section);
  else next.delete("section");
  if (p.page > 1) next.set("page", String(p.page));
  else next.delete("page");
  return next;
}

export function Library() {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const [sp, setSp] = useSearchParams();
  const parsed = parseParams(sp);
  const sections = (sectionsJson as SectionsDoc).sections;

  function patch(update: Partial<ParsedParams> & { resetPage?: boolean }) {
    const merged: ParsedParams = {
      ...parsed,
      ...update,
      page: update.resetPage ? 1 : update.page ?? parsed.page,
    };
    setSp(writeParams(sp, merged));
  }

  const filtered = useMemo(() => {
    return vocab.filter((v) => {
      if (parsed.hsk.size && !parsed.hsk.has(v.hsk_level)) return false;
      if (parsed.section !== "all" && v.section !== parsed.section) return false;
      const p = progress[v.id];
      const status = p?.status ?? "new";
      if (parsed.status.size && !parsed.status.has(status)) return false;
      if (parsed.starred === "yes" && !p?.starred) return false;
      if (parsed.starred === "no" && p?.starred) return false;
      return true;
    });
  }, [vocab, progress, parsed]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(parsed.page, totalPages);
  const start = (page - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  function toggleHsk(lvl: 1 | 2 | 3) {
    const next = new Set(parsed.hsk);
    if (next.has(lvl)) next.delete(lvl);
    else next.add(lvl);
    patch({ hsk: next, resetPage: true });
  }

  function toggleStatus(s: "new" | "learning" | "learned") {
    const next = new Set(parsed.status);
    if (next.has(s)) next.delete(s);
    else next.add(s);
    patch({ status: next, resetPage: true });
  }

  function cycleStarred() {
    const order: Array<ParsedParams["starred"]> = ["any", "yes", "no"];
    const i = order.indexOf(parsed.starred);
    patch({ starred: order[(i + 1) % order.length], resetPage: true });
  }

  function anyFilter(): boolean {
    return (
      parsed.hsk.size > 0 ||
      parsed.status.size > 0 ||
      parsed.starred !== "any" ||
      parsed.section !== "all"
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Library</h1>
        <p className="mt-1 text-sm text-neutral-400">
          {filtered.length.toLocaleString()} of{" "}
          {vocab.length.toLocaleString()} shown
          {anyFilter() ? (
            <>
              {" · "}
              <button
                onClick={() =>
                  setSp(
                    writeParams(sp, {
                      hsk: new Set(),
                      status: new Set(),
                      starred: "any",
                      section: "all",
                      page: 1,
                    }),
                  )
                }
                className="underline hover:text-neutral-200"
              >
                clear filters
              </button>
            </>
          ) : null}
        </p>
      </div>

      <section className="space-y-3">
        <FilterRow label="HSK">
          {[1, 2, 3].map((n) => (
            <Chip
              key={n}
              label={`HSK ${n}`}
              active={parsed.hsk.has(n as 1 | 2 | 3)}
              onClick={() => toggleHsk(n as 1 | 2 | 3)}
            />
          ))}
        </FilterRow>
        <FilterRow label="Status">
          {(["new", "learning", "learned"] as const).map((s) => (
            <Chip
              key={s}
              label={s}
              active={parsed.status.has(s)}
              onClick={() => toggleStatus(s)}
            />
          ))}
          <Chip
            label={
              parsed.starred === "any"
                ? "starred: any"
                : parsed.starred === "yes"
                  ? "starred only"
                  : "unstarred only"
            }
            active={parsed.starred !== "any"}
            onClick={cycleStarred}
          />
        </FilterRow>
        <FilterRow label="Section">
          <select
            value={parsed.section}
            onChange={(e) =>
              patch({ section: e.target.value, resetPage: true })
            }
            className="rounded border border-neutral-800 bg-neutral-900 px-2 py-1 text-sm"
          >
            <option value="all">All sections</option>
            {sections.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </FilterRow>
      </section>

      <ul className="divide-y divide-neutral-900 overflow-hidden rounded-lg border border-neutral-800">
        {pageItems.length === 0 ? (
          <li className="px-4 py-8 text-center text-sm text-neutral-500">
            No words match these filters.
          </li>
        ) : (
          pageItems.map((v) => {
            const p = progress[v.id] ?? null;
            return (
              <li key={v.id} className="px-3 py-3 sm:px-4">
                <div className="flex items-baseline justify-between gap-2">
                  <Link
                    to={`/word/${v.id}`}
                    className="flex min-w-0 flex-1 items-baseline gap-2"
                  >
                    <span className="zh text-2xl">{v.simplified}</span>
                    <span className="truncate text-sm text-neutral-400">
                      {v.pinyin}
                    </span>
                  </Link>
                  <RowActions id={v.id} progress={p} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-400">
                  <span className="truncate">{v.english[0]}</span>
                  <span className="rounded bg-neutral-800 px-1.5 py-0.5">
                    HSK {v.hsk_level}
                  </span>
                  <span className="rounded bg-neutral-800 px-1.5 py-0.5">
                    {v.section ?? "—"}
                  </span>
                  <StatusBadge status={p?.status ?? "new"} />
                </div>
              </li>
            );
          })
        )}
      </ul>

      {totalPages > 1 ? (
        <Pager
          page={page}
          totalPages={totalPages}
          onGo={(n) => patch({ page: n })}
        />
      ) : null}
    </div>
  );
}

function FilterRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="min-w-[4.5rem] text-xs uppercase tracking-wide text-neutral-500">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: "new" | "learning" | "learned";
}) {
  const cls =
    status === "learned"
      ? "bg-emerald-900/50 text-emerald-200"
      : status === "learning"
        ? "bg-amber-900/50 text-amber-200"
        : "bg-neutral-800 text-neutral-400";
  return <span className={`rounded px-1.5 py-0.5 ${cls}`}>{status}</span>;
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
        onClick={() =>
          updateProgress(id, (prev) => toggleStarred(prev, id))
        }
        className={
          "rounded px-2 py-1 text-sm transition " +
          (starred
            ? "text-amber-300 hover:bg-neutral-800"
            : "text-neutral-500 hover:bg-neutral-800 hover:text-neutral-200")
        }
      >
        {starred ? "★" : "☆"}
      </button>
      {isLearned ? (
        <button
          aria-label="Mark unknown"
          onClick={() =>
            updateProgress(id, (prev) => resetToNew(prev, id))
          }
          className="rounded px-2 py-1 text-xs text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
          title="Reset to unlearned"
        >
          ↺
        </button>
      ) : (
        <button
          onClick={() =>
            updateProgress(id, (prev) => markLearned(prev, id))
          }
          className="rounded bg-emerald-900/60 px-2 py-1 text-xs text-emerald-100 hover:bg-emerald-900/80"
        >
          known
        </button>
      )}
    </div>
  );
}

function Pager({
  page,
  totalPages,
  onGo,
}: {
  page: number;
  totalPages: number;
  onGo: (n: number) => void;
}) {
  return (
    <nav className="flex items-center justify-between gap-2 text-sm">
      <button
        onClick={() => onGo(Math.max(1, page - 1))}
        disabled={page === 1}
        className="rounded border border-neutral-800 px-3 py-1.5 text-neutral-300 disabled:opacity-40"
      >
        ← prev
      </button>
      <span className="text-neutral-400">
        page{" "}
        <input
          type="number"
          min={1}
          max={totalPages}
          value={page}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (!Number.isNaN(n)) onGo(Math.min(totalPages, Math.max(1, n)));
          }}
          className="w-14 rounded border border-neutral-800 bg-neutral-900 px-2 py-0.5 text-center text-neutral-100"
        />{" "}
        / {totalPages}
      </span>
      <button
        onClick={() => onGo(Math.min(totalPages, page + 1))}
        disabled={page === totalPages}
        className="rounded border border-neutral-800 px-3 py-1.5 text-neutral-300 disabled:opacity-40"
      >
        next →
      </button>
    </nav>
  );
}
