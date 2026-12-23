// Coerce a raw progress row (as returned by Apps Script / Sheets) into
// a strongly-typed ProgressRow. Split out from useProgress.ts so unit
// tests can import it without pulling in the sync + settings modules
// that rely on import.meta.env.

import type { ProgressRow } from "./types.ts";

function coerceBool(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  if (typeof v === "string") return v.toLowerCase() === "true";
  return Boolean(v);
}

function coerceNum(v: unknown, dflt = 0): number {
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    if (!Number.isNaN(n)) return n;
  }
  return dflt;
}

function normalizeStatus(v: unknown): ProgressRow["status"] {
  if (v === "learning" || v === "learned" || v === "new") return v;
  return "new";
}

function coerceOptString(v: unknown): string | undefined {
  if (v == null) return undefined;
  const s = String(v);
  return s === "" ? undefined : s;
}

// Hydrate a numeric field that must distinguish "absent" from "zero".
// Empty strings and null/undefined → undefined so the summary page
// classifies the word as "no reading exposure recorded" rather than
// "seen zero times".
function coerceOptNum(v: unknown): number | undefined {
  if (v == null) return undefined;
  if (typeof v === "number") return Number.isFinite(v) ? v : undefined;
  if (typeof v === "string") {
    if (v.trim() === "") return undefined;
    const n = Number(v);
    return Number.isNaN(n) ? undefined : n;
  }
  return undefined;
}

export function normalizeProgressRow(raw: Partial<ProgressRow>): ProgressRow {
  return {
    id: String(raw.id ?? ""),
    starred: coerceBool(raw.starred),
    status: normalizeStatus(raw.status),
    ease: coerceNum(raw.ease, 2.5),
    interval_days: coerceNum(raw.interval_days, 0),
    reps: coerceNum(raw.reps, 0),
    due: String(raw.due ?? new Date().toISOString()),
    last_reviewed: String(raw.last_reviewed ?? ""),
    review_count: coerceNum(raw.review_count, 0),
    correct_count: coerceNum(raw.correct_count, 0),
    updated_at: coerceOptString(raw.updated_at),
    story_seen_count: coerceOptNum(raw.story_seen_count),
    story_last_seen: coerceOptString(raw.story_last_seen),
    cards_done: coerceOptNum(raw.cards_done),
    sentences_done: coerceOptNum(raw.sentences_done),
    data: coerceOptString(raw.data),
  };
}
