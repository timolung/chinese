// Stories gallery. Filter by HSK level, section, and read-state.
// Sorted by how much of each story you can read (default), by HSK level
// or by book. Default read filter is unread so new visits
// surface what's next.
// Filter state lives in sessionStorage so the back button from a
// story reader restores the previous view, without relying on router
// history semantics (HashRouter + useSearchParams has edge cases).

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import storiesIndex from "../../data/stories.index.json";
import { groupByReadiness, STRETCH_PCT } from "../coverage/coverage.ts";
import { ReadableChip } from "../coverage/ReadableChip.tsx";
import { useStoryCoverage } from "../coverage/useStoryCoverage.ts";
import {
  groupByBook,
  groupByLevel,
  hskLabel,
  type StoryGroup,
} from "../stories/groupStories.ts";
import { StoryGroups } from "../stories/StoryGroups.tsx";
import { useStoriesRead } from "../stories/useStoriesRead.ts";
import { HSK_KEY, READ_KEY, SECTION_KEY, SORT_KEY } from "../stories/storyFilters.ts";
import type { StoryIndexEntry } from "../stories/types.ts";

const index = storiesIndex as StoryIndexEntry[];

type HskLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;
type HskFilter = "all" | HskLevel;
type ReadFilter = "all" | "unread" | "read";
type SortBy = "level" | "story" | "ready";

const HSK_LEVELS: HskLevel[] = [1, 2, 3, 4, 5, 6, 7];

function readHsk(): HskFilter {
  try {
    const v = sessionStorage.getItem(HSK_KEY);
    const n = Number(v);
    if (Number.isFinite(n) && n >= 1 && n <= 7) return n as HskLevel;
  } catch {
    /* ignore */
  }
  return "all";
}

function readSection(): string {
  try {
    return sessionStorage.getItem(SECTION_KEY) ?? "all";
  } catch {
    return "all";
  }
}

function readReadFilter(): ReadFilter {
  try {
    const v = sessionStorage.getItem(READ_KEY);
    if (v === "all" || v === "read") return v;
  } catch {
    /* ignore */
  }
  return "unread";
}

function readSortBy(): SortBy {
  try {
    const v = sessionStorage.getItem(SORT_KEY);
    if (v === "level" || v === "story") return v;
  } catch {
    /* ignore */
  }
  return "ready";
}

function persist(key: string, value: string) {
  try {
    if (value === "all") sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

function persistReadFilter(v: ReadFilter) {
  try {
    // "unread" is the default; clear the key so a default visit
    // doesn't carry a stale explicit value.
    if (v === "unread") sessionStorage.removeItem(READ_KEY);
    else sessionStorage.setItem(READ_KEY, v);
  } catch {
    /* ignore */
  }
}

function persistSortBy(v: SortBy) {
  try {
    if (v === "ready") sessionStorage.removeItem(SORT_KEY);
    else sessionStorage.setItem(SORT_KEY, v);
  } catch {
    /* ignore */
  }
}

export function Stories() {
  const { read, has: isRead } = useStoriesRead();
  const { status, scoreOf, retry } = useStoryCoverage();
  const [hsk, setHskState] = useState<HskFilter>(readHsk);
  const [section, setSectionState] = useState<string>(readSection);
  const [readFilter, setReadFilterState] =
    useState<ReadFilter>(readReadFilter);
  const [sortBy, setSortByState] = useState<SortBy>(readSortBy);

  const setHsk = (v: HskFilter) => {
    setHskState(v);
    persist(HSK_KEY, String(v));
  };
  const setSection = (v: string) => {
    setSectionState(v);
    persist(SECTION_KEY, v);
  };
  const setReadFilter = (v: ReadFilter) => {
    setReadFilterState(v);
    persistReadFilter(v);
  };
  const setSortBy = (v: SortBy) => {
    setSortByState(v);
    persistSortBy(v);
  };

  const anyFilter =
    hsk !== "all" ||
    section !== "all" ||
    readFilter !== "all" ||
    sortBy !== "ready";

  const clearFilters = () => {
    setHsk("all");
    setSection("all");
    // Unread is the default on entry, but "clear" means show
    // everything: read and unread together.
    setReadFilter("all");
    setSortBy("ready");
  };

  const sections = useMemo(() => {
    const s = new Set<string>();
    for (const e of index) s.add(e.section);
    return [...s].sort();
  }, []);

  // Everything but the level filter, so the level menu can say how many
  // stories each choice would show.
  const anyLevel = useMemo(() => {
    return index.filter((e) => {
      if (section !== "all" && e.section !== section) return false;
      if (readFilter !== "all" && isRead(e.id) !== (readFilter === "read"))
        return false;
      if (sortBy === "ready" && status === "ready")
        return (scoreOf(e.id)?.pct ?? 0) >= STRETCH_PCT;
      return true;
    });
    // read.size changes on every markRead/markUnread; isRead is a
    // closure over that same Map so no need to list it separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, readFilter, read.size, sortBy, status, scoreOf]);

  const filtered = useMemo(
    () => anyLevel.filter((e) => hsk === "all" || e.hsk_level === hsk),
    [anyLevel, hsk],
  );
  const countAt = (lvl: HskLevel) =>
    anyLevel.filter((e) => e.hsk_level === lvl).length;

  const groups = useMemo((): StoryGroup[] => {
    if (sortBy === "story") return groupByBook(filtered);
    // Without scores there is nothing to sort by; levels still help.
    if (sortBy === "level" || status === "failed") return groupByLevel(filtered);
    return groupByReadiness(filtered, scoreOf).map((g) => ({
      key: g.title,
      title: g.title,
      subtitle: g.hint,
      note: `${g.entries.length} stories`,
      entries: g.entries,
    }));
  }, [filtered, sortBy, status, scoreOf]);
  const loading = sortBy === "ready" && status === "loading";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Stories
        </h1>
        <p className="mt-1 text-sm text-text-muted">
          {loading ? "" : `${filtered.length.toLocaleString()} of `}
          {index.length.toLocaleString()} {loading ? "stories" : "shown"}
          {anyFilter ? (
            <>
              {" · "}
              <button
                onClick={clearFilters}
                className="underline text-accent"
              >
                clear filters
              </button>
            </>
          ) : null}
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1">
          <select
            aria-label="Sort stories"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortBy)}
            className="rounded-sm border border-accent bg-accent-bg px-2 py-1 text-[11px] text-accent-fg transition-colors"
          >
            <option value="ready">Ready for you</option>
            <option value="level">By level</option>
            <option value="story">By story</option>
          </select>
          <Chip
            active={readFilter === "unread"}
            onClick={() => setReadFilter("unread")}
            label="Unread"
            size="sm"
          />
          <Chip
            active={readFilter === "read"}
            onClick={() => setReadFilter("read")}
            label="Read"
            size="sm"
          />
          <select
            aria-label="HSK level"
            value={hsk === "all" ? "all" : String(hsk)}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "all") setHsk("all");
              else setHsk(Number(v) as HskLevel);
            }}
            className={
              "rounded-sm border px-2 py-1 text-[11px] transition-colors " +
              (hsk !== "all"
                ? "border-accent bg-accent-bg text-accent-fg"
                : // Sized for "Level", not its longest option, to fit a phone.
                  "w-16 border-border bg-surface text-text-muted hover:border-accent-border focus:border-accent-border")
            }
          >
            <option value="all">Level</option>
            {HSK_LEVELS.map((lvl) => (
              <option key={lvl} value={String(lvl)}>
                {hskLabel(lvl)}
                {loading ? "" : ` · ${countAt(lvl)}`}
              </option>
            ))}
          </select>
        </div>
        <details className="rounded-md border border-border bg-surface">
          <summary className="cursor-pointer select-none px-3 py-2 text-xs text-text-muted transition-colors hover:text-accent">
            Section filter {section !== "all" ? `· ${section}` : ""}
          </summary>
          <div className="flex flex-wrap gap-1.5 border-t border-border p-3">
            <Chip
              active={section === "all"}
              onClick={() => setSection("all")}
              label="all"
              size="sm"
            />
            {sections.map((s) => (
              <Chip
                key={s}
                active={section === s}
                onClick={() => setSection(s)}
                label={s}
                size="sm"
              />
            ))}
          </div>
        </details>
      </div>

      {sortBy === "ready" && status === "failed" ? (
        <p className="text-sm text-text-muted">
          Couldn't work out what you can read, so these are by level.{" "}
          <button onClick={retry} className="underline text-accent">
            Try again
          </button>
        </p>
      ) : null}

      {loading ? (
        <p className="text-sm text-text-dim">Working out what you can read…</p>
      ) : filtered.length === 0 && sortBy === "ready" && status === "ready" ? (
        <div className="rounded-lg border border-dashed border-border bg-surface p-6 text-sm text-text-muted">
          Nothing here is at least {STRETCH_PCT}% readable yet. Marking words you
          already know as Known raises the score.{" "}
          <button
            onClick={() => setSortBy("level")}
            className="underline text-accent"
          >
            See all by level
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface p-6 text-sm text-text-muted">
          {readFilter === "read"
            ? "No read stories match this filter yet."
            : "No unread stories match this filter."}
        </div>
      ) : (
        <StoryGroups
          groups={groups}
          isRead={isRead}
          badgeFor={(id) => <ReadableChip score={scoreOf(id)} />}
        />
      )}

      <div className="pt-4 text-xs text-text-dim">
        <Link to="/review" className="underline transition-colors hover:text-accent">
          ← Learn
        </Link>
      </div>
    </div>
  );
}

type ChipProps = {
  active: boolean;
  onClick: () => void;
  label: string;
  size?: "default" | "sm";
};

function Chip({ active, onClick, label, size = "default" }: ChipProps) {
  const pad = size === "sm" ? "px-2 py-1 text-[11px]" : "px-3 py-1.5 text-xs";
  return (
    <button
      onClick={onClick}
      className={`${pad} whitespace-nowrap rounded-sm border transition-colors duration-200 ${
        active
          ? "border-accent bg-accent-bg text-accent-fg"
          : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent"
      }`}
    >
      {label}
    </button>
  );
}
