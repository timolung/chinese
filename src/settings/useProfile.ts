// Per-browser user profile: lets a user override the compiled-in sync
// backend URL for their own browser. Singleton pattern matches the
// existing hooks in this codebase (useStoriesRead, useStarredVideos).
//
// Changing the override invalidates the cached password and in-memory
// progress state, so credentials and rows keyed to the previous target
// are never sent to the new one.

import { useEffect, useState } from "react";
import {
  flushProgressNow,
  resetProgressCache,
} from "../data/useProgress.ts";
import { clearCachedPassword, getSheetsUrl } from "../data/sync.ts";

const KEY = "profile.v1";

type ProfileFile = {
  sheetsUrl?: string;
};

type Profile = {
  sheetsUrl: string;
};

const empty: Profile = { sheetsUrl: "" };

let state: Profile | null = null;
const subs = new Set<() => void>();

function load(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...empty };
    const parsed = JSON.parse(raw) as ProfileFile;
    return {
      sheetsUrl: typeof parsed.sheetsUrl === "string" ? parsed.sheetsUrl : "",
    };
  } catch {
    return { ...empty };
  }
}

function save(p: Profile) {
  try {
    const file: ProfileFile = {};
    if (p.sheetsUrl) file.sheetsUrl = p.sheetsUrl;
    if (Object.keys(file).length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(file));
  } catch {
    /* ignore */
  }
}

function ensure(): Profile {
  if (state === null) state = load();
  return state;
}

function notify() {
  for (const s of subs) s();
}

// Module-level getter so non-React callers (sync.ts, useProgress.ts
// beacons) can resolve the override without a hook.
export function getProfileSheetsUrl(): string {
  return ensure().sheetsUrl;
}

// Internal setter that just mutates localStorage + notifies subscribers.
function writeProfile(next: Profile): void {
  state = next;
  save(next);
  notify();
}

const DEFAULT_SHEETS_URL = (import.meta.env.VITE_SHEETS_URL as
  | string
  | undefined) ?? "";

// Resolve what `getSheetsUrl()` would return for a given override.
// Mirrors the precedence rule in src/data/sync.ts — keep in sync.
function resolveTarget(override: string): string {
  return override || DEFAULT_SHEETS_URL;
}

// Shared invalidation path: flush pending writes to the OLD target
// first (best-effort), then drop the cached password and in-memory
// progress state before the swap takes effect.
async function invalidateForTargetSwap(): Promise<void> {
  try {
    await flushProgressNow();
  } catch {
    /* best effort; proceed with swap */
  }
  clearCachedPassword();
  resetProgressCache();
}

// Public setter. If the resolved sync target changes, invalidate.
export async function setProfileSheetsUrl(url: string): Promise<void> {
  const prevResolved = getSheetsUrl();
  const nextResolved = resolveTarget(url);
  if (prevResolved !== nextResolved) {
    await invalidateForTargetSwap();
  }
  writeProfile({ ...ensure(), sheetsUrl: url });
}

export async function clearProfile(): Promise<void> {
  const prevResolved = getSheetsUrl();
  const nextResolved = resolveTarget("");
  if (prevResolved !== nextResolved) {
    await invalidateForTargetSwap();
  }
  writeProfile({ ...empty });
}

export function useProfile(): {
  sheetsUrl: string;
  setSheetsUrl: (url: string) => Promise<void>;
  clear: () => Promise<void>;
} {
  const [, bump] = useState(0);
  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    return () => void subs.delete(n);
  }, []);
  const p = ensure();
  return {
    sheetsUrl: p.sheetsUrl,
    setSheetsUrl: setProfileSheetsUrl,
    clear: clearProfile,
  };
}
