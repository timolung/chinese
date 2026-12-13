// Stories gallery. Filter by HSK level and section; grouped by book.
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

const HSK_KEY = "stories.filter.hsk.v1";
const SECTION_KEY = "stories.filter.section.v1";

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

function persist(key: string, value: string) {
  try {
    if (value === "all") sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

export function Stories() {
  const { has: isRead } = useStoriesRead();
  const [hsk, setHskState] = useState<HskFilter>(readHsk);
  const [section, setSectionState] = useState<string>(readSection);

  const setHsk = (v: HskFilter) => {
    setHskState(v);
    persist(HSK_KEY, String(v));
  };
  const setSection = (v: string) => {
    setSectionState(v);
    persist(SECTION_KEY, v);
  };

  const sections = useMemo(() => {
    const s = new Set<string>();
    for (const e of index) s.add(e.section);
    return [...s].sort();
  }, []);

  const hskCounts = useMemo(() => {
    const out = { 1: 0, 2: 0, 3: 0, all: index.length };
    for (const e of index) out[e.hsk_level]++;
    return out;
  }, []);

  const filtered = useMemo(() => {
    return index.filter((e) => {
      if (hsk !== "all" && e.hsk_level !== hsk) return false;
      if (section !== "all" && e.section !== section) return false;
      return true;
    });
  }, [hsk, section]);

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
        <h1 className="text-2xl font-semibold">Stories</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Graded classical readers from{" "}
          <a
            href="https://github.com/lbm364dl/graded-readers"
            target="_blank"
            rel="noreferrer"
            className="underline hover:text-neutral-200"
          >
            graded-readers
          </a>
          . Tap any word for pinyin + meaning.
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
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
        </div>
        <details className="rounded-lg border border-neutral-800 bg-neutral-950">
          <summary className="cursor-pointer select-none px-3 py-2 text-xs text-neutral-400 hover:text-neutral-200">
            Section filter {section !== "all" ? `· ${section}` : ""}
          </summary>
          <div className="flex flex-wrap gap-1.5 border-t border-neutral-900 p-3">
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
        <div className="rounded-lg border border-dashed border-neutral-800 bg-neutral-950 p-6 text-sm text-neutral-400">
          No stories match this filter.
        </div>
      ) : (
        byBook.map(([bookId, list]) => (
          <section key={bookId} className="space-y-2">
            <header className="flex items-baseline justify-between gap-3">
              <h2 className="truncate text-sm font-medium text-neutral-200">
                {list[0]!.book_title_zh}
                {list[0]!.book_title_en ? (
                  <span className="ml-2 text-xs text-neutral-500">
                    {list[0]!.book_title_en}
                  </span>
                ) : null}
              </h2>
              <span className="shrink-0 text-xs text-neutral-500">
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

      <div className="pt-4 text-xs text-neutral-500">
        <Link to="/" className="underline hover:text-neutral-300">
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
      className={`${pad} rounded border transition ${
        active
          ? "border-neutral-300 bg-neutral-100 text-neutral-900"
          : "border-neutral-800 bg-neutral-900 text-neutral-200 hover:border-neutral-700"
      }`}
    >
      {label}
    </button>
  );
}
