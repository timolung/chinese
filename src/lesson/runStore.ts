// Lessons in progress on this device, kept in localStorage so leaving or
// reloading keeps your place. Separate per profile (keyed by backend URL).
// A run is deleted once its lesson is finished; only the saved lesson row
// (lessonRows.ts) outlives it.

import { create } from "zustand";
import { getAuth, subscribeAuth } from "../data/auth.ts";
import { startRun, type Run } from "./engine.ts";
import { wordIdsOf } from "./lessonRows.ts";

const KEY = "lesson.runs.v1";

export type SavedRun = {
  run: Run;
  at: number; // ms, last touched
  storyId?: string; // set once the closing story has been opened
};

type Profile = { activeId: string | null; runs: Record<string, SavedRun> };

type State = Profile & {
  // The lesson just finished, for the recap. Not persisted.
  finished: { id: string; run: Run } | null;
  // Make a lesson the current one, picking up its run if it has one.
  open: (lessonId: string) => void;
  restart: (lessonId: string) => void;
  save: (lessonId: string, patch: Partial<Omit<SavedRun, "at">>) => void;
  finish: (lessonId: string) => void;
};

const EMPTY: Profile = { activeId: null, runs: {} };

function readAll(): Record<string, Profile> {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return all && typeof all === "object" ? all : {};
  } catch {
    return {};
  }
}

const profileKey = () => getAuth()?.url ?? "";

function load(): Profile {
  const p = readAll()[profileKey()];
  return p && typeof p.runs === "object" && p.runs ? p : EMPTY;
}

function persist({ activeId, runs }: Profile) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ ...readAll(), [profileKey()]: { activeId, runs } }),
    );
  } catch {
    /* ignore */
  }
}

export const useLessonRuns = create<State>((set, get) => {
  function update(next: Partial<State>) {
    set(next);
    persist(get());
  }
  const put = (id: string, s: SavedRun) => ({ ...get().runs, [id]: s });
  const fresh = (id: string): SavedRun => ({
    run: startRun(wordIdsOf(id)),
    at: Date.now(),
  });
  return {
    ...load(),
    finished: null,
    open(id) {
      const runs = put(id, get().runs[id] ?? fresh(id));
      update({ activeId: id, runs, finished: null });
    },
    restart(id) {
      update({ activeId: id, runs: put(id, fresh(id)), finished: null });
    },
    save(id, patch) {
      const prev = get().runs[id];
      if (prev) update({ runs: put(id, { ...prev, ...patch, at: Date.now() }) });
    },
    finish(id) {
      const { [id]: done, ...runs } = get().runs;
      if (!done) return;
      update({ activeId: null, runs, finished: { id, run: done.run } });
    },
  };
});

// Log out / switch profile: show that profile's runs instead.
subscribeAuth(() => useLessonRuns.setState({ ...load(), finished: null }));

// Opened but not one answer given doesn't count as in progress.
export function inProgress(runs: Record<string, SavedRun>, id: string): boolean {
  return (runs[id]?.run.turn ?? 0) > 0;
}

// The lesson "Continue lesson" resumes: the last one touched.
export function latestInProgress(runs: Record<string, SavedRun>): string | null {
  const ids = Object.keys(runs).filter((id) => inProgress(runs, id));
  return ids.sort((a, b) => runs[b].at - runs[a].at)[0] ?? null;
}
