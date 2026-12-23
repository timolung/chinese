// The official list repeats some words at several HSK levels (白 at 1 and
// 3), with the same reading and meaning. The app treats each as one word:
// the entry at its lowest level. Pure.

import type { Progress, ProgressRow, Vocab } from "./types.ts";
import { normalizeProgressRow } from "./normalizeProgressRow.ts";

// sameAs: id of a repeat → id of the entry kept.
export function collapseRepeats(all: Vocab[]): {
  vocab: Vocab[];
  sameAs: Map<string, string>;
} {
  const kept = new Map<string, Vocab>();
  for (const v of all) {
    const k = kept.get(v.simplified);
    if (!k || v.hsk_level < k.hsk_level) kept.set(v.simplified, v);
  }
  const sameAs = new Map<string, string>();
  for (const v of all) {
    const { id } = kept.get(v.simplified)!;
    if (id !== v.id) sameAs.set(v.id, id);
  }
  return { vocab: all.filter((v) => !sameAs.has(v.id)), sameAs };
}

const isBlank = (r: ProgressRow) =>
  !r.starred && r.status === "new" && !r.review_count && !r.story_seen_count;

const time = (iso: string | undefined) => (iso && Date.parse(iso)) || 0;

function merge(a: ProgressRow, b: ProgressRow): ProgressRow {
  // The schedule reviewed last; one never reviewed doesn't count.
  const last =
    b.status !== "new" &&
    (a.status === "new" || time(b.last_reviewed) > time(a.last_reviewed))
      ? b
      : a;
  return {
    ...last,
    id: a.id,
    starred: a.starred || b.starred,
    review_count: a.review_count + b.review_count,
    correct_count: a.correct_count + b.correct_count,
    story_seen_count: (a.story_seen_count ?? 0) + (b.story_seen_count ?? 0),
    story_last_seen:
      time(b.story_last_seen) > time(a.story_last_seen)
        ? b.story_last_seen
        : a.story_last_seen,
  };
}

// Rows to save so that progress on repeats moves to the entry kept. The
// repeats' rows are blanked (the sheet can't delete), so running it again
// changes nothing.
export function mergeRepeats(
  progress: Progress,
  sameAs: Map<string, string>,
): ProgressRow[] {
  const out = new Map<string, ProgressRow>();
  for (const [from, to] of sameAs) {
    const row = progress[from];
    if (!row || isBlank(row)) continue;
    const kept = out.get(to) ?? progress[to] ?? normalizeProgressRow({ id: to });
    out.set(to, merge(kept, row));
    // 0, not left out: the sheet keeps the old value of a missing field.
    out.set(from, { ...normalizeProgressRow({ id: from }), story_seen_count: 0 });
  }
  return [...out.values()];
}
