// Where you are in each long story: the part last opened. Only turning a page
// saves one, so a story of a single part never has a place. A story is in
// progress when it has a place and isn't marked read.

import type { Progress } from "../data/types.ts";
import { readingOf, READING_PREFIX } from "./readingRow.ts";

export type Place = {
  part: number;
  of?: number; // how many parts; missing on places saved before it was kept
  at: string; // when it last changed
};

export function placesIn(progress: Progress): Map<string, Place> {
  const places = new Map<string, Place>();
  for (const row of Object.values(progress)) {
    if (!row.id.startsWith(READING_PREFIX)) continue;
    const { part, of } = readingOf(row);
    if (part === undefined) continue;
    places.set(row.id.slice(READING_PREFIX.length), { part, of, at: row.updated_at ?? "" });
  }
  return places;
}

// The one read last comes first.
export function byLastRead<T extends { id: string }>(entries: T[], places: Map<string, Place>): T[] {
  const at = (e: T) => places.get(e.id)?.at ?? "";
  return [...entries].sort((a, b) => at(b).localeCompare(at(a)));
}
