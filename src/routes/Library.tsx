// Browse all vocab with combinable AND-filters, pagination, and
// per-row quick-mark actions (star, "known", "reset"). Filter state
// is mirrored to the URL search params so filter combos are linkable.

import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { useProgress } from "../data/useProgress.ts";
import { OtherWordRows } from "../library/OtherWordRows.tsx";
import { otherWords, searchOther } from "../library/otherWords.ts";
import { SearchInput } from "../library/SearchInput.tsx";
import { useSavedFilters } from "../library/useSavedFilters.ts";
import { useWordSearch } from "../library/useWordSearch.ts";
import { WordRow } from "../library/WordRow.tsx";
import { useCedictMap } from "../stories/useCedictMap.ts";
import { Pager } from "../ui/Pager.tsx";
import { LevelPicker } from "../ui/LevelPicker.tsx";
import { Chip } from "../ui/Chip.tsx";
import sectionsJson from "../../data/sections.json";

type SectionsDoc = { sections: string[] };

const PAGE_SIZE = 50;

// HSK 3.0 levels. 7 represents the merged "7+" tier (formerly 7/8/9).
type HskLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const NO_FILTERS = { hsk: new Set<HskLevel>(), status: new Set<never>(), starred: "any", section: "all" } as const;

type ParsedParams = {
  q: string;
  hsk: Set<HskLevel>;
  status: Set<"new" | "learning" | "learned">;
  starred: "any" | "yes" | "no";
  section: string | "all";
  other: boolean; // words outside the HSK list instead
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
  const other = sp.get("other") === "1";
  return { q, hsk, status, starred, section, other, page };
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
  if (p.other) next.set("other", "1");
  else next.delete("other");
  if (p.page > 1) next.set("page", String(p.page));
  else next.delete("page");
  return next;
}

export function Library() {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const [sp, setSp] = useSearchParams();
  useSavedFilters(sp, setSp);
  const parsed = parseParams(sp);
  const score = useWordSearch(parsed.q);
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
      if (!score(v)) return false;
      return true;
    });
    if (!parsed.q) return list;
    return list
      .map((v) => ({ v, s: score(v) }))
      .sort((a, b) => b.s - a.s)
      .map((x) => x.v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vocab, progress, spKey, score]);

  const { map: dictionary, failed, retry } = useCedictMap(parsed.other);
  const others = useMemo(
    () => (dictionary ? otherWords(dictionary, new Set(vocab.map((v) => v.simplified))) : null),
    [dictionary, vocab],
  );
  const otherHits = useMemo(() => (others ? searchOther(others, parsed.q) : []), [others, parsed.q]);
  const shown = parsed.other ? otherHits : filtered;

  const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const page = Math.min(parsed.page, totalPages);
  const start = (page - 1) * PAGE_SIZE;
  const pager = <Pager page={page} totalPages={totalPages} onGo={(n) => patch({ page: n })} />;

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
      parsed.section !== "all" ||
      parsed.other
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Dictionary
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          {parsed.other && !others
            ? failed
              ? "The dictionary couldn't be loaded"
              : "Loading the dictionary…"
            : `${shown.length.toLocaleString()} of ${(others ?? vocab).length.toLocaleString()} shown`}
          {failed && parsed.other ? (
            <button onClick={retry} className="ml-2 min-h-11 text-accent underline">
              Try again
            </button>
          ) : null}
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
                          other: false,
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
          <div className="w-60">
            <LevelPicker
              levels={[...parsed.hsk]}
              // replace: a slide would otherwise add a back step per level.
              onChange={(next) => patch({ hsk: new Set(next as HskLevel[]), other: false, resetPage: true }, { replace: true })}
              size="sm"
            />
          </div>
          <Chip
            label="Not in HSK"
            tall
            active={parsed.other}
            // The other filters are about HSK words and your progress with them.
            onClick={() => patch({ ...NO_FILTERS, other: !parsed.other, resetPage: true })}
          />
        </FilterRow>
        {parsed.other ? null : (
          <>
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
          </>
        )}
      </section>

      {parsed.other && !others ? null : (
        <>
          {pager}
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {shown.length === 0 ? (
              <li className="px-4 py-8 text-center text-sm text-text-dim">
                No words match these filters.
              </li>
            ) : parsed.other ? (
              <OtherWordRows words={otherHits.slice(start, start + PAGE_SIZE)} />
            ) : (
              filtered.slice(start, start + PAGE_SIZE).map((v) => (
                <WordRow key={v.id} word={v} progress={progress[v.id] ?? null} search={sp.toString()} />
              ))
            )}
          </ul>

          {pager}
        </>
      )}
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
