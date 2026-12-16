// Offline-first progress state. Writes land in localStorage + an
// in-memory cache immediately and are flushed to the Apps Script
// backend in debounced, single-flight batches. Reconcile merges the
// server snapshot with local pending writes using newest-wins by
// `updated_at`. Unsent writes are persisted so a tab close does not
// drop them.

import { useEffect, useRef, useState } from "react";
import type { ProgressRow } from "./types.ts";
import {
  clearCachedPassword,
  fetchProgress,
  getCachedPassword,
  getSheetsUrl,
  hasSheetsUrl,
  setCachedPassword,
  writeProgress,
  WriteLockedOutError,
  WriteUnauthorizedError,
} from "./sync.ts";
import { promptForPassword } from "./passwordPrompter.ts";

const CACHE_KEY = "progress_cache_v1";
const PENDING_KEY = "progress_pending_v1";
const FLUSH_DELAY_MS = 1500;
const FLUSH_CHUNK = 200;
const STALE_RECONCILE_MS = 60_000;
const RETRY_AFTER_ERROR_MS = 30_000;

let cache: Record<string, ProgressRow> | null = null;
let pendingWrites: Map<string, ProgressRow> = new Map();
// Rows mid-flight in an active POST. Prevents a reconcile firing
// concurrently with a write from clobbering an optimistic UI change.
let inflightRows: Map<string, ProgressRow> = new Map();
let flushTimer: number | null = null;
let flushPromise: Promise<void> | null = null;
let reconcilePromise: Promise<void> | null = null;
let lastReconcileAt = 0;
let lastError: Error | null = null;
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

function loadPending(): Map<string, ProgressRow> {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return new Map();
    const obj = JSON.parse(raw) as Record<string, ProgressRow>;
    return new Map(Object.entries(obj));
  } catch {
    return new Map();
  }
}

function savePending() {
  try {
    const obj: Record<string, ProgressRow> = {};
    for (const [id, row] of pendingWrites) obj[id] = row;
    localStorage.setItem(PENDING_KEY, JSON.stringify(obj));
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

function coerceOptString(v: unknown): string | undefined {
  if (v == null) return undefined;
  const s = String(v);
  return s === "" ? undefined : s;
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
    updated_at: coerceOptString(raw.updated_at),
  };
}

// Compare rows ignoring updated_at. Used to detect "round-tripped
// without server-side timestamp" vs. "real divergence".
function rowsEqualExceptTimestamp(a: ProgressRow, b: ProgressRow): boolean {
  return (
    a.id === b.id &&
    a.starred === b.starred &&
    a.status === b.status &&
    a.ease === b.ease &&
    a.interval_days === b.interval_days &&
    a.reps === b.reps &&
    a.due === b.due &&
    a.last_reviewed === b.last_reviewed &&
    a.review_count === b.review_count &&
    a.correct_count === b.correct_count
  );
}

function mergeRow(
  local: ProgressRow | undefined,
  server: ProgressRow,
): { row: ProgressRow; localIsNewer: boolean } {
  if (!local) return { row: server, localIsNewer: false };
  const lU = local.updated_at;
  const sU = server.updated_at;
  if (lU && sU) {
    const lt = new Date(lU).getTime();
    const st = new Date(sU).getTime();
    return lt > st
      ? { row: local, localIsNewer: true }
      : { row: server, localIsNewer: false };
  }
  if (!lU && sU) return { row: server, localIsNewer: false };
  if (lU && !sU) {
    // Server doesn't track updated_at yet (sheet pre-migration). Avoid
    // an infinite push loop by taking the server copy when the data
    // round-tripped unchanged; otherwise this is a dropped write that
    // we should re-push.
    if (rowsEqualExceptTimestamp(local, server)) {
      return { row: server, localIsNewer: false };
    }
    return { row: local, localIsNewer: true };
  }
  return { row: server, localIsNewer: false };
}

async function doReconcile(): Promise<void> {
  if (!hasSheetsUrl()) {
    cache = cache ?? {};
    return;
  }
  const raw = await fetchProgress();
  const serverNormalized: Record<string, ProgressRow> = {};
  for (const [id, row] of Object.entries(raw)) {
    const normalized = normalizeRow(row as Partial<ProgressRow>);
    serverNormalized[id] = { ...normalized, id };
  }
  const next: Record<string, ProgressRow> = {};
  const current = cache ?? {};
  const reRequeue: ProgressRow[] = [];
  // Union of ids on either side.
  const allIds = new Set<string>([
    ...Object.keys(current),
    ...Object.keys(serverNormalized),
  ]);
  for (const id of allIds) {
    const local = current[id];
    const server = serverNormalized[id];
    if (!server) {
      // Local-only row (never made it to the sheet). Keep locally and
      // queue a push so the next flush heals the gap.
      if (local) {
        next[id] = local;
        reRequeue.push(local);
      }
      continue;
    }
    const { row, localIsNewer } = mergeRow(local, server);
    next[id] = row;
    if (localIsNewer && local) reRequeue.push(local);
  }
  // Pending writes and inflight rows always win over a reconcile:
  // they represent user intent that hasn't been confirmed yet.
  for (const [id, row] of pendingWrites) next[id] = row;
  for (const [id, row] of inflightRows) next[id] = row;
  // Re-queue local-newer rows (minus anything already pending).
  for (const row of reRequeue) {
    if (!pendingWrites.has(row.id) && !inflightRows.has(row.id)) {
      pendingWrites.set(row.id, row);
    }
  }
  if (reRequeue.length > 0) {
    savePending();
    scheduleFlush();
  }
  cache = next;
  saveLocal(next);
  lastReconcileAt = Date.now();
  lastError = null;
  notify();
}

async function reconcile(): Promise<void> {
  if (reconcilePromise) return reconcilePromise;
  reconcilePromise = (async () => {
    try {
      await doReconcile();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      notify();
    } finally {
      reconcilePromise = null;
    }
  })();
  return reconcilePromise;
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

async function doFlush(): Promise<void> {
  flushTimer = null;
  if (pendingWrites.size === 0) return;
  const pw = await ensurePassword();
  if (!pw) return; // Keep pending for the next attempt.
  const allRows = Array.from(pendingWrites.values());
  for (let i = 0; i < allRows.length; i += FLUSH_CHUNK) {
    const chunk = allRows.slice(i, i + FLUSH_CHUNK);
    // Move chunk from pending → inflight so a concurrent reconcile
    // can't let the server copy win against a mid-flight write.
    for (const r of chunk) {
      inflightRows.set(r.id, r);
      pendingWrites.delete(r.id);
    }
    savePending();
    try {
      await writeProgress(chunk, pw);
      for (const r of chunk) inflightRows.delete(r.id);
      lastError = null;
    } catch (err) {
      for (const r of chunk) {
        inflightRows.delete(r.id);
        if (!pendingWrites.has(r.id)) pendingWrites.set(r.id, r);
      }
      savePending();
      if (err instanceof WriteUnauthorizedError) {
        clearCachedPassword();
        lastError = err;
        notify();
        // Re-prompt immediately so the user doesn't have to tap again.
        // The explanatory message surfaces in the modal.
        const retry = await promptForPassword(
          "expired",
          "That password didn't match.",
        );
        if (retry) {
          setCachedPassword(retry);
          // Retry this chunk inline before moving on.
          try {
            for (const r of chunk) {
              inflightRows.set(r.id, r);
              pendingWrites.delete(r.id);
            }
            savePending();
            await writeProgress(chunk, retry);
            for (const r of chunk) inflightRows.delete(r.id);
            lastError = null;
          } catch (err2) {
            for (const r of chunk) {
              inflightRows.delete(r.id);
              if (!pendingWrites.has(r.id)) pendingWrites.set(r.id, r);
            }
            savePending();
            lastError = err2 instanceof Error ? err2 : new Error(String(err2));
            notify();
            return;
          }
        } else {
          return;
        }
      } else if (err instanceof WriteLockedOutError) {
        lastError = err;
        notify();
        return;
      } else {
        lastError = err instanceof Error ? err : new Error(String(err));
        notify();
        // Retry after a delay.
        window.setTimeout(() => {
          void flushNow();
        }, RETRY_AFTER_ERROR_MS);
        return;
      }
    }
  }
  notify();
}

async function flushNow(): Promise<void> {
  if (flushPromise) return flushPromise;
  flushPromise = (async () => {
    try {
      await doFlush();
    } finally {
      flushPromise = null;
    }
  })();
  return flushPromise;
}

if (typeof window !== "undefined") {
  // On tab hide/close, best-effort beacon of outstanding writes. The
  // Apps Script endpoint JSON.parses the raw body, so Content-Type
  // text/plain avoids a preflight that Safari would reject.
  const sendBeaconNow = () => {
    if (pendingWrites.size === 0 && inflightRows.size === 0) return;
    const url = getSheetsUrl();
    const pw = getCachedPassword();
    if (!url || !pw) return;
    const rows = [
      ...Array.from(inflightRows.values()),
      ...Array.from(pendingWrites.values()),
    ];
    const body = JSON.stringify({ action: "progress", password: pw, data: rows });
    try {
      navigator.sendBeacon?.(url, new Blob([body], { type: "text/plain" }));
    } catch {
      /* ignore */
    }
  };
  window.addEventListener("pagehide", sendBeaconNow);
  window.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") sendBeaconNow();
  });
}

// Initialize module state from localStorage once (lazily, on first
// access) so we never lose a pending write that outlived a page close.
function initCache() {
  if (cache !== null) return;
  cache = loadLocal();
  pendingWrites = loadPending();
  // Pending writes override cache so UI shows latest intent on reload.
  for (const [id, row] of pendingWrites) cache[id] = row;
  if (pendingWrites.size > 0) scheduleFlush();
}

export function useProgress(): {
  data: Record<string, ProgressRow>;
  reloading: boolean;
} {
  const [, bump] = useState(0);
  const [reloading, setReloading] = useState(false);
  const didInit = useRef(false);

  if (cache === null) initCache();

  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    // Only trigger reconcile on the first useProgress mount per page
    // load. Re-mounts (route switches) don't re-fetch.
    if (!didInit.current && lastReconcileAt === 0 && !reconcilePromise) {
      didInit.current = true;
      setReloading(true);
      void reconcile().finally(() => setReloading(false));
    }
    return () => {
      subs.delete(n);
    };
  }, []);

  return { data: cache ?? {}, reloading };
}

// Update one progress row. Writes to in-memory + localStorage, queues
// a debounced flush, and stamps `updated_at` so the server can tell
// which side is newer during reconcile.
export function updateProgress(
  id: string,
  update: (prev: ProgressRow | null) => ProgressRow,
): ProgressRow {
  if (cache === null) initCache();
  const prev = cache![id] ?? null;
  const next = update(prev);
  next.updated_at = new Date().toISOString();
  cache![id] = next;
  saveLocal(cache!);
  pendingWrites.set(id, next);
  savePending();
  if (!getCachedPassword()) {
    void ensurePassword();
  }
  scheduleFlush();
  notify();
  return next;
}

export function getProgress(id: string): ProgressRow | null {
  if (cache === null) initCache();
  return cache![id] ?? null;
}

export async function flushProgressNow(): Promise<void> {
  if (flushTimer != null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  await flushNow();
}

export function hasPendingWrites(): boolean {
  return pendingWrites.size > 0 || inflightRows.size > 0;
}

// Discard in-memory + pending state. Used when the sync target changes
// (profile override swapped) so stale rows keyed to the previous
// backend don't get pushed to the new one. Callers should flushNow()
// before calling this if they want outstanding writes to land at the
// old target first.
export function resetProgressCache(): void {
  cache = {};
  pendingWrites = new Map();
  inflightRows = new Map();
  lastReconcileAt = 0;
  lastError = null;
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
  notify();
}

// Explicit full sync: flush any pending writes, then fetch and merge.
// Used by the Sync button in the header.
export async function syncProgressNow(): Promise<void> {
  await flushProgressNow();
  await reconcile();
  // The reconcile may have re-queued local-newer rows. Flush again so
  // the server state matches local before we report "synced".
  if (pendingWrites.size > 0) {
    await flushProgressNow();
  }
}

export type SyncStatus = {
  pending: number;
  lastReconcileAt: number;
  error: Error | null;
  syncing: boolean;
};

export function useSyncStatus(): SyncStatus {
  const [, bump] = useState(0);

  if (cache === null) initCache();

  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    // Trigger initial reconcile in case nothing else did (feed-only
    // sessions don't call useProgress).
    if (lastReconcileAt === 0 && !reconcilePromise && hasSheetsUrl()) {
      void reconcile();
    }
    // On tab refocus after being hidden a while, re-sync.
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      const stale = Date.now() - lastReconcileAt > STALE_RECONCILE_MS;
      if (stale && !reconcilePromise && hasSheetsUrl()) {
        void reconcile();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      subs.delete(n);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return {
    pending: pendingWrites.size + inflightRows.size,
    lastReconcileAt,
    error: lastError,
    syncing: flushPromise !== null || reconcilePromise !== null,
  };
}
