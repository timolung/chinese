// Offline-first progress state. Reads mirror the Apps Script `progress`
// sheet via the enrichment sibling; writes go to localStorage
// immediately and are flushed to the sheet in debounced batches.

import { useEffect, useState } from "react";
import type { ProgressRow } from "./types.ts";
import {
  clearCachedPassword,
  fetchProgress,
  getCachedPassword,
  hasSheetsUrl,
  setCachedPassword,
  writeProgress,
  WriteUnauthorizedError,
} from "./sync.ts";
import { promptForPassword } from "./passwordPrompter.ts";

const CACHE_KEY = "progress_cache_v1";
const FLUSH_DELAY_MS = 1500;

let cache: Record<string, ProgressRow> | null = null;
let inflight: Promise<void> | null = null;
let pendingWrites: Map<string, ProgressRow> = new Map();
let flushTimer: number | null = null;
const subs = new Set<() => void>();

function notify() {
  for (const s of subs) s();
}

function loadLocal(): Record<string, ProgressRow> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, ProgressRow>;
  } catch {
    return {};
  }
}

function saveLocal(data: Record<string, ProgressRow>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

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

function normalizeRow(raw: Partial<ProgressRow>): ProgressRow {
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
  };
}

async function reconcile(): Promise<void> {
  if (!hasSheetsUrl()) {
    cache = cache ?? {};
    return;
  }
  const raw = await fetchProgress();
  const next: Record<string, ProgressRow> = {};
  for (const [id, row] of Object.entries(raw)) {
    const normalized = normalizeRow(row as Partial<ProgressRow>);
    next[id] = { ...normalized, id };
  }
  // Pending writes haven't reached the server yet. If we blindly
  // overwrite the cache with the fetch result, a tap landing during
  // the reconcile window gets visually reverted — the "click, then
  // unclick" bug on Star/Known. Preserve pending writes so the UI
  // stays consistent with what we're about to push next.
  for (const [id, row] of pendingWrites) {
    next[id] = row;
  }
  cache = next;
  saveLocal(next);
  notify();
}

function scheduleFlush() {
  if (flushTimer != null) window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => {
    void flushNow();
  }, FLUSH_DELAY_MS);
}

let promptingPassword = false;

async function ensurePassword(): Promise<string | null> {
  let pw = getCachedPassword();
  if (pw) return pw;
  if (promptingPassword) return null;
  promptingPassword = true;
  try {
    pw = await promptForPassword();
    if (pw) setCachedPassword(pw);
    return pw;
  } finally {
    promptingPassword = false;
  }
}

async function flushNow(): Promise<void> {
  flushTimer = null;
  if (pendingWrites.size === 0) return;
  const rows = Array.from(pendingWrites.values());
  pendingWrites = new Map();
  const pw = await ensurePassword();
  if (!pw) {
    for (const r of rows) pendingWrites.set(r.id, r);
    return;
  }
  try {
    await writeProgress(rows, pw);
  } catch (err) {
    for (const r of rows) {
      if (!pendingWrites.has(r.id)) pendingWrites.set(r.id, r);
    }
    if (err instanceof WriteUnauthorizedError) {
      clearCachedPassword();
    }
    console.warn("progress flush failed", err);
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    if (pendingWrites.size > 0) {
      // Best-effort synchronous-ish beacon.
      const pw = getCachedPassword();
      if (pw) {
        const rows = Array.from(pendingWrites.values());
        navigator.sendBeacon?.(
          import.meta.env.VITE_SHEETS_URL as string,
          new Blob(
            [
              JSON.stringify({
                action: "progress",
                password: pw,
                data: rows,
              }),
            ],
            { type: "application/json" },
          ),
        );
      }
    }
  });
}

export function useProgress(): {
  data: Record<string, ProgressRow>;
  reloading: boolean;
} {
  const [, bump] = useState(0);
  const [reloading, setReloading] = useState(false);

  if (cache === null) cache = loadLocal();

  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    if (!inflight) {
      setReloading(true);
      inflight = reconcile()
        .catch(() => {})
        .finally(() => {
          inflight = null;
          setReloading(false);
        });
    }
    return () => {
      subs.delete(n);
    };
  }, []);

  return { data: cache ?? {}, reloading };
}

// Update one progress row. Writes to in-memory + localStorage + queues
// a debounced flush. Returns the resulting row.
export function updateProgress(
  id: string,
  update: (prev: ProgressRow | null) => ProgressRow,
): ProgressRow {
  if (cache === null) cache = loadLocal();
  const prev = cache[id] ?? null;
  const next = update(prev);
  cache[id] = next;
  saveLocal(cache);
  pendingWrites.set(id, next);
  // Prompt eagerly on first dirty write so the modal appears right
  // after the user's first rating rather than 1.5s later.
  if (!getCachedPassword()) {
    void ensurePassword();
  }
  scheduleFlush();
  notify();
  return next;
}

export function getProgress(id: string): ProgressRow | null {
  if (cache === null) cache = loadLocal();
  return cache[id] ?? null;
}

export async function flushProgressNow(): Promise<void> {
  if (flushTimer != null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  await flushNow();
}

export function hasPendingWrites(): boolean {
  return pendingWrites.size > 0;
}
