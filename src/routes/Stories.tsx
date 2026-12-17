// Stories gallery. Filter by HSK level, section, and read-state;
// grouped by book. Default view hides stories marked read — tap the
// "Read" chip to flip to read-only. HSK chips toggle off when
// tapped while active (no explicit "all" chip; nothing selected ==
// all levels).
// Filter state lives in sessionStorage so the back button from a
// story reader restores the previous view, without relying on router
// history semantics (HashRouter + useSearchParams has edge cases).

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import storiesIndex from "../../data/stories.index.json";
import { StoryCard } from "../stories/StoryCard.tsx";
import { StoryCardMenu } from "../stories/StoryCardMenu.tsx";
import { useStoriesRead } from "../stories/useStoriesRead.ts";
import type { StoryIndexEntry } from "../stories/types.ts";

const index = storiesIndex as StoryIndexEntry[];

// HSK 3.0: levels 7, 8, 9 were merged into a single "7+" tier, so
// stories are tagged 1–7 and the UI labels 7 as "HSK 7+".
type HskLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;
type HskFilter = "all" | HskLevel;
type ReadFilter = "all" | "unread" | "read";
type ReadSort = "recent" | "book";

const HSK_LEVELS: HskLevel[] = [1, 2, 3, 4, 5, 6, 7];

function hskLabel(lvl: HskLevel): string {
  return lvl === 7 ? "HSK 7+" : `HSK ${lvl}`;
}

const HSK_KEY = "stories.filter.hsk.v1";
const SECTION_KEY = "stories.filter.section.v1";
const READ_KEY = "stories.filter.read.v1";
const READ_SORT_KEY = "stories.filter.readSort.v1";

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

function readReadSort(): ReadSort {
  try {
    const v = sessionStorage.getItem(READ_SORT_KEY);
    if (v === "book") return "book";
  } catch {
    /* ignore */
  }
  return "recent";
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

function persistReadSort(v: ReadSort) {
  try {
    if (v === "recent") sessionStorage.removeItem(READ_SORT_KEY);
    else sessionStorage.setItem(READ_SORT_KEY, v);
  } catch {
    /* ignore */
  }
}

export function Stories() {
  const { read, has: isRead } = useStoriesRead();
  const readTimestamp = (id: string): number => read.get(id) ?? 0;
  const [hsk, setHskState] = useState<HskFilter>(readHsk);
  const [section, setSectionState] = useState<string>(readSection);
  const [readFilter, setReadFilterState] =
    useState<ReadFilter>(readReadFilter);
  const [readSort, setReadSortState] = useState<ReadSort>(readReadSort);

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
  const setReadSort = (v: ReadSort) => {
    setReadSortState(v);
    persistReadSort(v);
  };

  const sections = useMemo(() => {
    const s = new Set<string>();
    for (const e of index) s.add(e.section);
    return [...s].sort();
  }, []);

  // HSK level counts respect the active Read filter so the dropdown
  // reflects what the user will see after picking a level.
  const hskCounts = useMemo(() => {
    const out: Record<HskLevel, number> = {
      1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0,
    };
    for (const e of index) {
      if (readFilter !== "all") {
        const r = isRead(e.id);
        if (readFilter === "read" ? !r : r) continue;
      }
      out[e.hsk_level]++;
    }
    return out;
    // read.size changes on every markRead/markUnread; isRead is a
    // closure over that same Map so no need to list it separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readFilter, read.size]);

  const readCounts = useMemo(() => {
    let r = 0;
    for (const e of index) if (isRead(e.id)) r++;
    return { all: index.length, unread: index.length - r, read: r };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [read.size]);

  const filtered = useMemo(() => {
    return index.filter((e) => {
      if (hsk !== "all" && e.hsk_level !== hsk) return false;
      if (section !== "all" && e.section !== section) return false;
      if (readFilter !== "all") {
        const r = isRead(e.id);
        if (readFilter === "read" ? !r : r) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hsk, section, readFilter, read.size]);

  // Group filtered → book, each book sorted by hsk_level then source_ref.
  const byBook = useMemo(() => {
    const map = new Map<string, StoryIndexEntry[]>();
    for (const e of filtered) {
      if (!map.has(e.book_id)) map.set(e.book_id, []);
      map.get(e.book_id)!.push(e);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        if (a.hsk_level !== b.hsk_level) return a.hsk_level - b.hsk_level;
        return a.source_ref.localeCompare(b.source_ref);
      });
    }
    return [...map.entries()].sort((a, b) =>
      a[1][0]!.book_title_zh.localeCompare(b[1][0]!.book_title_zh, "zh"),
    );
  }, [filtered]);

  // Read-only view is sorted by most-recently-read (newest first),
  // flat — ignoring book grouping — so the "what did I just read"
  // thread is obvious.
  const recentlyRead = useMemo(() => {
    if (readFilter !== "read" || readSort !== "recent") return [];
    return [...filtered].sort(
      (a, b) => readTimestamp(b.id) - readTimestamp(a.id),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, readFilter, readSort, read.size]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Stories
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Graded classical readers from{" "}
          <a
            href="https://github.com/lbm364dl/graded-readers"
            target="_blank"
            rel="noreferrer"
            className="underline transition-colors hover:text-accent"
          >
            graded-readers
          </a>
          . Tap any word for pinyin + meaning.
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Chip
            active={readFilter === "all"}
            onClick={() => setReadFilter("all")}
            label={`All · ${readCounts.all}`}
          />
          <Chip
            active={readFilter === "unread"}
            onClick={() => setReadFilter("unread")}
            label={`Unread · ${readCounts.unread}`}
          />
          <Chip
            active={readFilter === "read"}
            onClick={() => setReadFilter("read")}
            label={`Read · ${readCounts.read}`}
          />
          <select
            value={hsk === "all" ? "all" : String(hsk)}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "all") setHsk("all");
              else setHsk(Number(v) as HskLevel);
            }}
            className={
              "rounded-sm border px-2 py-1.5 text-xs transition-colors " +
              (hsk !== "all"
                ? "border-accent bg-accent-bg text-accent-fg"
                : "border-border bg-surface text-text-muted hover:border-accent-border focus:border-accent-border")
            }
          >
            <option value="all">All levels · {readCounts[readFilter]}</option>
            {HSK_LEVELS.map((lvl) => (
              <option key={lvl} value={String(lvl)}>
                {hskLabel(lvl)} · {hskCounts[lvl]}
              </option>
            ))}
          </select>
        </div>
        {readFilter === "read" ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] uppercase tracking-wide text-text-dim">
              Sort
            </span>
            <Chip
              active={readSort === "recent"}
              onClick={() => setReadSort("recent")}
              label="Recently read"
              size="sm"
            />
            <Chip
              active={readSort === "book"}
              onClick={() => setReadSort("book")}
              label="By book"
              size="sm"
            />
          </div>
        ) : null}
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

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface p-6 text-sm text-text-muted">
          {readFilter === "read"
            ? "No read stories match this filter yet."
            : "No unread stories match this filter."}
        </div>
      ) : readFilter === "read" && readSort === "recent" ? (
        <section className="space-y-2">
          <header className="flex items-baseline justify-between gap-3">
            <h2 className="truncate font-display text-base font-medium text-text">
              Recently read
            </h2>
            <span className="shrink-0 text-xs text-text-dim">
              {recentlyRead.length} stories
            </span>
          </header>
          <ul className="grid gap-2 sm:grid-cols-2">
            {recentlyRead.map((e) => (
              <li key={e.id}>
                <StoryCardMenu storyId={e.id} read={isRead(e.id)}>
                  <StoryCard entry={e} read={isRead(e.id)} />
                </StoryCardMenu>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        byBook.map(([bookId, list]) => (
          <section key={bookId} className="space-y-2">
            <header className="flex items-baseline justify-between gap-3">
              <h2 className="truncate font-display text-base font-medium text-text">
                {list[0]!.book_title_zh}
                {list[0]!.book_title_en ? (
                  <span className="ml-2 text-xs text-text-dim">
                    {list[0]!.book_title_en}
                  </span>
                ) : null}
              </h2>
              <span className="shrink-0 text-xs text-text-dim">
                {list.length} chapters
              </span>
            </header>
            <ul className="grid gap-2 sm:grid-cols-2">
              {list.map((e) => (
                <li key={e.id}>
                  <StoryCardMenu storyId={e.id} read={isRead(e.id)}>
                    <StoryCard entry={e} read={isRead(e.id)} />
                  </StoryCardMenu>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <div className="pt-4 text-xs text-text-dim">
        <Link to="/" className="underline transition-colors hover:text-accent">
          ← Home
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
      className={`${pad} rounded-sm border transition-colors duration-200 ${
        active
          ? "border-accent bg-accent-bg text-accent-fg"
          : "border-border bg-surface text-text-muted hover:border-accent-border hover:text-accent"
      }`}
    >
      {label}
    </button>
  );
}
