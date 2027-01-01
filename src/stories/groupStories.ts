// Gallery groupings: by HSK level, or by book.

import type { StoryIndexEntry } from "./types.ts";

export type StoryGroup = {
  key: string;
  title: string;
  subtitle?: string | null;
  note: string;
  entries: StoryIndexEntry[];
};

// HSK 3.0: levels 7, 8, 9 were merged into a single "7+" tier, so
// stories are tagged 1–7 and the UI labels 7 as "HSK 7+".
export function hskLabel(level: number): string {
  return level === 7 ? "HSK 7+" : `HSK ${level}`;
}

const byRef = (a: StoryIndexEntry, b: StoryIndexEntry) =>
  a.source_ref.localeCompare(b.source_ref);
const byTitle = (a: StoryIndexEntry, b: StoryIndexEntry) =>
  a.book_title_zh.localeCompare(b.book_title_zh, "zh");
const chapters = (n: number) => `${n} chapters`;

function groupBy<K>(entries: StoryIndexEntry[], keyOf: (e: StoryIndexEntry) => K) {
  const map = new Map<K, StoryIndexEntry[]>();
  for (const e of entries) {
    const list = map.get(keyOf(e));
    if (list) list.push(e);
    else map.set(keyOf(e), [e]);
  }
  return [...map];
}

// Within a level, a book's chapters stay together.
export function groupByLevel(entries: StoryIndexEntry[]): StoryGroup[] {
  return groupBy(entries, (e) => e.hsk_level)
    .sort((a, b) => a[0] - b[0])
    .map(([level, list]) => ({
      key: String(level),
      title: hskLabel(level),
      note: chapters(list.length),
      entries: list.sort((a, b) => byTitle(a, b) || byRef(a, b)),
    }));
}

export function groupByBook(entries: StoryIndexEntry[]): StoryGroup[] {
  return groupBy(entries, (e) => e.book_id)
    .sort((a, b) => byTitle(a[1][0]!, b[1][0]!))
    .map(([book, list]) => ({
      key: book,
      title: list[0]!.book_title_zh,
      subtitle: list[0]!.book_title_en,
      note: chapters(list.length),
      entries: list.sort((a, b) => a.hsk_level - b.hsk_level || byRef(a, b)),
    }));
}

// The first `limit` stories, in their groups. A group with none of them is left out.
export function firstOf(groups: StoryGroup[], limit: number): StoryGroup[] {
  let left = limit;
  return groups.flatMap((g) => {
    const entries = g.entries.slice(0, left);
    left -= entries.length;
    return entries.length > 0 ? [{ ...g, entries }] : [];
  });
}
