// Stories gallery. Filter by HSK level, section, and read-state;
// grouped by book. Default view hides stories marked read — tap the
// "Read" chip (top-right of the chip row) to flip to read-only.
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

type HskFilter = "all" | 1 | 2 | 3;
type ReadFilter = "unread" | "read";

const HSK_KEY = "stories.filter.hsk.v1";
const SECTION_KEY = "stories.filter.section.v1";
const READ_KEY = "stories.filter.read.v1";

function readHsk(): HskFilter {
  try {
    const v = sessionStorage.getItem(HSK_KEY);
    if (v === "1" || v === "2" || v === "3") return Number(v) as 1 | 2 | 3;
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
    if (sessionStorage.getItem(READ_KEY) === "read") return "read";
  } catch {
    /* ignore */
  }
  return "unread";
}

function persist(key: string, value: string) {
  try {
    if (value === "all") sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

export function Stories() {
  const { read, has: isRead } = useStoriesRead();
  const [hsk, setHskState] = useState<HskFilter>(readHsk);
  const [section, setSectionState] = useState<string>(readSection);
  const [readFilter, setReadFilterState] =
    useState<ReadFilter>(readReadFilter);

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
    // "unread" is the default — clear the key so the default persists.
    persist(READ_KEY, v === "unread" ? "all" : v);
  };

  const sections = useMemo(() => {
    const s = new Set<string>();
    for (const e of index) s.add(e.section);
    return [...s].sort();
  }, []);

  // HSK chip counts reflect the active Read filter so the number
  // matches what the user will actually see after tapping a level.
  const hskCounts = useMemo(() => {
    const out = { 1: 0, 2: 0, 3: 0, all: 0 };
    for (const e of index) {
      const r = isRead(e.id);
      if (readFilter === "read" ? !r : r) continue;
      out.all++;
      out[e.hsk_level]++;
    }
    return out;
    // read.size changes on every markRead/markUnread; isRead is a
    // closure over that same Map so no need to list it separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readFilter, read.size]);

  const readCount = useMemo(() => {
    let n = 0;
    for (const e of index) if (isRead(e.id)) n++;
    return n;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [read.size]);

  const filtered = useMemo(() => {
    return index.filter((e) => {
      if (hsk !== "all" && e.hsk_level !== hsk) return false;
      if (section !== "all" && e.section !== section) return false;
      const r = isRead(e.id);
      if (readFilter === "read" ? !r : r) return false;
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
            active={hsk === "all"}
            onClick={() => setHsk("all")}
            label={`All · ${hskCounts.all}`}
          />
          {[1, 2, 3].map((lvl) => (
            <Chip
              key={lvl}
              active={hsk === lvl}
              onClick={() => setHsk(lvl as 1 | 2 | 3)}
              label={`HSK ${lvl} · ${hskCounts[lvl as 1 | 2 | 3]}`}
            />
          ))}
          <div className="ml-auto">
            <Chip
              active={readFilter === "read"}
              onClick={() =>
                setReadFilter(readFilter === "read" ? "unread" : "read")
              }
              label={`Read · ${readCount}`}
            />
          </div>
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

      {byBook.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-surface p-6 text-sm text-text-muted">
          {readFilter === "read"
            ? "No read stories match this filter yet."
            : "No unread stories match this filter."}
        </div>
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
