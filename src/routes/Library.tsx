// Browse all vocab with combinable AND-filters, pagination, and
// per-row quick-mark actions (star, "known", "reset"). Filter state
// is mirrored to the URL search params so filter combos are linkable.

import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { updateProgress, useProgress } from "../data/useProgress.ts";
import { matchesQuery, scoreQuery } from "../library/search.ts";
import { SearchInput } from "../library/SearchInput.tsx";
import { LibraryTabs } from "../ui/LibraryTabs.tsx";
import { autoSpeak } from "../speech/autoSpeak.ts";
import { markLearned, resetToNew, toggleStarred } from "../review/sm2.ts";
import { Chip } from "../ui/Chip.tsx";
import sectionsJson from "../../data/sections.json";
import type { ProgressRow } from "../data/types.ts";

type SectionsDoc = { sections: string[] };

const PAGE_SIZE = 50;

// HSK 3.0 levels; vocab currently only holds 1–3 but the filter
// surfaces 4–7 via the dropdown so the UI is ready when higher-tier
// vocab lands. 7 represents the merged "7+" tier (formerly 7/8/9).
type HskLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;
const HIGHER_LEVELS: HskLevel[] = [4, 5, 6, 7];

function hskLabel(lvl: HskLevel): string {
  return lvl === 7 ? "HSK 7+" : `HSK ${lvl}`;
}

type ParsedParams = {
  q: string;
  hsk: Set<HskLevel>;
  status: Set<"new" | "learning" | "learned">;
  starred: "any" | "yes" | "no";
  section: string | "all";
  page: number;
};

function parseParams(sp: URLSearchParams): ParsedParams {
  const q = sp.get("q") ?? "";
  const hsk = new Set<HskLevel>();
  for (const v of sp.get("hsk")?.split(",") ?? []) {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 1 && n <= 7) hsk.add(n as HskLevel);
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
  return { q, hsk, status, starred, section, page };
}

function writeParams(sp: URLSearchParams, p: ParsedParams): URLSearchParams {
  const next = new URLSearchParams(sp);
  if (p.q) next.set("q", p.q);
  else next.delete("q");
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

// HSK 3.0 lists a handful of polysemous characters at multiple levels
// (打, 好, 花, etc.) — the upstream krmanik TSVs carry identical rows at
// each level, so for the library we collapse to the lowest level the
// character was introduced at.
function dedupeByHanzi<T extends { simplified: string; hsk_level: number }>(
  list: T[],
): T[] {
  const seen = new Map<string, T>();
  for (const v of list) {
    const prev = seen.get(v.simplified);
    if (!prev || v.hsk_level < prev.hsk_level) seen.set(v.simplified, v);
  }
  return [...seen.values()];
}

export function Library() {
  const rawVocab = useVocab();
  const vocab = useMemo(() => dedupeByHanzi(rawVocab), [rawVocab]);
  const { data: progress } = useProgress();
  const [sp, setSp] = useSearchParams();
  const parsed = parseParams(sp);
  const sections = (sectionsJson as SectionsDoc).sections;

  function patch(
    update: Partial<ParsedParams> & { resetPage?: boolean },
    opts?: { replace?: boolean },
  ) {
    const merged: ParsedParams = {
      ...parsed,
      ...update,
      page: update.resetPage ? 1 : update.page ?? parsed.page,
    };
    setSp(writeParams(sp, merged), { replace: opts?.replace ?? false });
  }

  // URL as a single stable key for memoizing filter work. Without this
  // the `parsed` object is reconstructed every render (Sets, new object
  // identity) so useMemo never actually memoizes — a problem during
  // delete when onChange fires faster than the 150 ms URL debounce.
  const spKey = sp.toString();
  const filtered = useMemo(() => {
    const list = vocab.filter((v) => {
      if (parsed.hsk.size && !parsed.hsk.has(v.hsk_level)) return false;
      if (parsed.section !== "all" && v.section !== parsed.section) return false;
      const p = progress[v.id];
      const status = p?.status ?? "new";
      if (parsed.status.size && !parsed.status.has(status)) return false;
      if (parsed.starred === "yes" && !p?.starred) return false;
      if (parsed.starred === "no" && p?.starred) return false;
      if (!matchesQuery(v, parsed.q)) return false;
      return true;
    });
    if (!parsed.q) return list;
    return list
      .map((v) => ({ v, s: scoreQuery(v, parsed.q) }))
      .sort((a, b) => b.s - a.s)
      .map((x) => x.v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vocab, progress, spKey]);

  // Per-HSK counts for the chip labels. Counts respect every active
  // filter except HSK itself, so each chip shows how many rows would
  // appear if that level were added to the current selection.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const hskCounts = useMemo(() => {
    const out: Record<HskLevel, number> = {
      1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0,
    };
    for (const v of vocab) {
      if (parsed.section !== "all" && v.section !== parsed.section) continue;
      const p = progress[v.id];
      const status = p?.status ?? "new";
      if (parsed.status.size && !parsed.status.has(status)) continue;
      if (parsed.starred === "yes" && !p?.starred) continue;
      if (parsed.starred === "no" && p?.starred) continue;
      if (!matchesQuery(v, parsed.q)) continue;
      out[v.hsk_level]++;
    }
    return out;
  }, [vocab, progress, spKey]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(parsed.page, totalPages);
  const start = (page - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  function toggleHsk(lvl: HskLevel) {
    const next = new Set(parsed.hsk);
    if (next.has(lvl)) next.delete(lvl);
    else next.add(lvl);
    patch({ hsk: next, resetPage: true });
  }

  // Dropdown holds at most one 4+ pick at a time; selecting replaces
  // any prior 4+ pick while preserving the 1–3 chip selections.
  function setHigherHsk(lvl: HskLevel | null) {
    const next = new Set<HskLevel>(
      [...parsed.hsk].filter((l) => l < 4) as HskLevel[],
    );
    if (lvl !== null) next.add(lvl);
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
      parsed.q !== "" ||
      parsed.hsk.size > 0 ||
      parsed.status.size > 0 ||
      parsed.starred !== "any" ||
      parsed.section !== "all"
    );
  }

  return (
    <div className="space-y-5">
      <LibraryTabs />
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Dictionary
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          {filtered.length.toLocaleString()} of{" "}
          {vocab.length.toLocaleString()} shown
          {anyFilter() ? (
            <>
              {" · "}
              <button
                onClick={() =>
                  setSp(
                    writeParams(sp, {
                      q: "",
                      hsk: new Set(),
                      status: new Set(),
                      starred: "any",
                      section: "all",
                      page: 1,
                    }),
                  )
                }
                className="underline text-accent"
              >
                clear filters
              </button>
            </>
          ) : null}
        </p>
      </div>

      <section className="space-y-3">
        <FilterRow label="Search">
          <SearchInput
            value={parsed.q}
            onChange={(q) =>
              patch({ q, resetPage: true }, { replace: true })
            }
            placeholder="hanzi, pinyin, or English"
            className="w-full max-w-xs rounded-sm border border-border bg-surface px-2 py-1 text-sm text-text placeholder:text-text-dim"
          />
        </FilterRow>
        <FilterRow label="HSK">
          {([1, 2, 3] as const).map((n) => (
            <Chip
              key={n}
              label={`HSK ${n} · ${hskCounts[n]}`}
              active={parsed.hsk.has(n)}
              onClick={() => toggleHsk(n)}
              size="sm"
            />
          ))}
          <HigherLevelSelect
            selected={
              [...parsed.hsk].find((l) => l >= 4) as HskLevel | undefined
            }
            counts={hskCounts}
            onChange={setHigherHsk}
          />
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
            className={
              "rounded-sm border px-2 py-1 text-xs transition-colors " +
              (parsed.section !== "all"
                ? "border-accent bg-accent-bg text-accent-fg"
                : "border-border bg-surface text-text-muted hover:border-accent-border")
            }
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

      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
        {pageItems.length === 0 ? (
          <li className="px-4 py-8 text-center text-sm text-text-dim">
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
                    state={{ fromLibrarySearch: sp.toString() }}
                    onClick={() => autoSpeak("library", v.simplified)}
                    className="flex min-w-0 flex-1 items-baseline gap-2"
                  >
                    <span className="zh text-2xl text-text">{v.simplified}</span>
                    <span className="truncate text-sm text-text-muted">
                      {v.pinyin}
                    </span>
                  </Link>
                  <RowActions id={v.id} progress={p} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-muted">
                  <span className="truncate">{v.english[0]}</span>
                  <span className="rounded-sm bg-surface-raised px-1.5 py-0.5">
                    HSK {v.hsk_level}
                  </span>
                  <span className="rounded-sm bg-surface-raised px-1.5 py-0.5">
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
      <span className="min-w-[4.5rem] text-xs uppercase tracking-wide text-text-dim">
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
      ? "bg-accent-bg text-sage-200"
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
          (starred ? "text-highlight" : "text-text-dim")
        }
      >
        {starred ? "★" : "☆"}
      </button>
      <button
        aria-label={isLearned ? "Mark not known" : "Mark known"}
        aria-pressed={isLearned}
        onClick={() =>
          updateProgress(id, (prev) =>
            isLearned ? resetToNew(prev, id) : markLearned(prev, id),
          )
        }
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
        className="rounded-sm border border-border bg-surface px-3 py-1.5 text-text disabled:opacity-40"
      >
        ← prev
      </button>
      <span className="text-text-muted">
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
          className="w-14 rounded-sm border border-border bg-surface px-2 py-0.5 text-center text-text"
        />{" "}
        / {totalPages}
      </span>
      <button
        onClick={() => onGo(Math.min(totalPages, page + 1))}
        disabled={page === totalPages}
        className="rounded-sm border border-border bg-surface px-3 py-1.5 text-text disabled:opacity-40"
      >
        next →
      </button>
    </nav>
  );
}

function HigherLevelSelect({
  selected,
  counts,
  onChange,
}: {
  selected: HskLevel | undefined;
  counts: Record<HskLevel, number>;
  onChange: (lvl: HskLevel | null) => void;
}) {
  const value = selected ? String(selected) : "none";
  const active = selected !== undefined;
  return (
    <select
      value={value}
      onChange={(e) => {
        const v = e.target.value;
        onChange(v === "none" ? null : (Number(v) as HskLevel));
      }}
      className={
        "rounded-sm border px-2 py-1 text-xs transition-colors " +
        (active
          ? "border-accent bg-accent-bg text-accent-fg"
          : "border-border bg-surface text-text-muted hover:border-accent-border")
      }
    >
      <option value="none">Levels+</option>
      {HIGHER_LEVELS.map((n) => (
        <option key={n} value={String(n)}>
          {hskLabel(n)} · {counts[n]}
        </option>
      ))}
    </select>
  );
}
