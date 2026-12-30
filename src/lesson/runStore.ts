// Lessons in progress: kept in the `data` of the lesson's own synced row
// (lessonRows.ts), so leaving keeps your place and another device can carry
// on. Once the lesson is finished only the sentences it used are kept, so
// redoing it can use others.

import { create } from "zustand";
import { getAuth, subscribeAuth } from "../data/auth.ts";
import { readData, writeData } from "../data/rowData.ts";
import type { ProgressRow } from "../data/types.ts";
import { getAllProgress, getProgress, subscribeProgress } from "../data/useProgress.ts";
import { seenIn, startRun, type Run, type Seen } from "./engine.ts";
import { isMarked, LESSON_ID_PREFIX, wordIdsOf } from "./lessonRows.ts";
import { toFiveParts } from "./parts.ts";

export type SavedRun = {
  run: Run;
  at: number; // ms, last touched
  storyId?: string; // set once the closing story has been opened
  quiz?: { storyId: string; left: number[] }; // questions about it not answered right yet
  aside?: true; // under way when the learner went elsewhere on the road: waits to be opened
  marked?: true; // it was marked as complete before (markComplete.ts)
};

type State = {
  // The lesson on screen. Kept for this tab only.
  activeId: string | null;
  runs: Record<string, SavedRun>;
  // The lesson just finished, for the recap. Not persisted.
  finished: { id: string; run: Run } | null;
  // Make a lesson the current one, picking up its run if it has one.
  open: (lessonId: string) => void;
  restart: (lessonId: string) => void;
  // The ones under way keep their place, but are no longer the one to do now.
  setAside: () => void;
  save: (lessonId: string, patch: Partial<Omit<SavedRun, "at">>) => void;
  finish: (lessonId: string) => void;
  // Take back a restart: a finished lesson still has its last results.
  drop: (lessonId: string) => void;
};

const ACTIVE_KEY = "lesson.active";

function savedActive(): string | null {
  try {
    return sessionStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}

function setActive(id: string | null): { activeId: string | null } {
  try {
    if (id) sessionStorage.setItem(ACTIVE_KEY, id);
    else sessionStorage.removeItem(ACTIVE_KEY);
  } catch {
    /* only lasts until a reload */
  }
  return { activeId: id };
}

// Parsed once per change, so a run stays the same object between renders.
const parsed = new Map<string, { data: string; saved: SavedRun | null }>();

function parse(row: ProgressRow): SavedRun | null {
  const data = row.data ?? "";
  const hit = parsed.get(row.id);
  if (hit?.data === data) return hit.saved;
  const v = readData<SavedRun>(row);
  const saved = Array.isArray(v?.run?.words) ? { ...v, run: toFiveParts(v.run) } : null;
  parsed.set(row.id, { data, saved });
  return saved;
}

function load(): Record<string, SavedRun> {
  const runs: Record<string, SavedRun> = {};
  for (const row of Object.values(getAllProgress())) {
    if (!row.data || !row.id.startsWith(LESSON_ID_PREFIX)) continue;
    const saved = parse(row);
    if (saved) runs[row.id] = saved;
  }
  return runs;
}

function seenBefore(id: string): Seen | undefined {
  const data = readData<{ run?: Run; seen?: Seen }>(getProgress(id));
  return Array.isArray(data?.run?.words) ? seenIn(data.run) : data?.seen;
}

export const useLessonRuns = create<State>((set, get) => {
  const fresh = (id: string): SavedRun => ({
    run: startRun(wordIdsOf(id), seenBefore(id)),
    at: Date.now(),
    ...(isMarked(getProgress(id)) ? { marked: true as const } : {}),
  });
  return {
    activeId: savedActive(),
    runs: load(),
    finished: null,
    open(id) {
      const { aside, ...run } = get().runs[id] ?? fresh(id);
      if (aside || !get().runs[id]) writeData(id, { ...run, at: Date.now() });
      set({ ...setActive(id), finished: null });
    },
    restart(id) {
      writeData(id, fresh(id));
      set({ ...setActive(id), finished: null });
    },
    setAside() {
      const { runs } = get();
      for (const id of Object.keys(runs))
        if (inProgress(runs, id) && !runs[id].aside) writeData(id, { ...runs[id], aside: true });
    },
    save(id, patch) {
      const prev = get().runs[id];
      if (prev) writeData(id, { ...prev, ...patch, at: Date.now() });
    },
    finish(id) {
      const done = get().runs[id];
      if (!done) return;
      set({ ...setActive(null), finished: { id, run: done.run } });
      writeData(id, { seen: seenIn(done.run) });
    },
    drop(id) {
      const begun = get().runs[id];
      if (!begun) return;
      if (get().activeId === id) set(setActive(null));
      writeData(id, begun.marked ? { marked: true } : { seen: seenIn(begun.run) });
    },
  };
});

subscribeProgress(() => {
  const runs = load();
  const old = useLessonRuns.getState().runs;
  const ids = Object.keys(runs);
  if (ids.length === Object.keys(old).length && ids.every((id) => runs[id] === old[id])) return;
  useLessonRuns.setState({ runs });
});

// Log out / switch profile.
subscribeAuth(() => {
  if (!getAuth()) useLessonRuns.setState({ ...setActive(null), finished: null });
});

// Lessons begun before they synced were kept in localStorage per backend
// URL. Move this account's over, once their rows are here.
const LEGACY_KEY = "lesson.runs.v1";

export function adoptLegacyRuns(): void {
  try {
    const all = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "null");
    const url = getAuth()?.url ?? "";
    if (!all?.[url]) return;
    for (const [id, saved] of Object.entries<SavedRun>(all[url].runs ?? {})) {
      const row = getProgress(id);
      if (row && !row.data && saved?.run?.turn > 0) writeData(id, saved);
    }
    delete all[url];
    localStorage.setItem(LEGACY_KEY, JSON.stringify(all));
  } catch {
    /* nothing usable */
  }
}
adoptLegacyRuns();

// Opened but not one answer given doesn't count as in progress.
export function inProgress(runs: Record<string, SavedRun>, id: string): boolean {
  return (runs[id]?.run.turn ?? 0) > 0;
}

// The lesson "Continue lesson" resumes: the last one touched.
export function latestInProgress(runs: Record<string, SavedRun>): string | null {
  const ids = Object.keys(runs).filter((id) => inProgress(runs, id) && !runs[id].aside);
  return ids.sort((a, b) => runs[b].at - runs[a].at)[0] ?? null;
}
