// Offline-first progress state. Writes land in localStorage + an
// in-memory cache immediately and are flushed to the Apps Script
// backend in debounced, single-flight batches. Reconcile merges the
// server snapshot with local pending writes using newest-wins by
// `updated_at`. Unsent writes are persisted so a tab close does not
// drop them.

import { useEffect, useRef, useState } from "react";
import type { ProgressRow } from "./types.ts";
import { normalizeProgressRow } from "./normalizeProgressRow.ts";
import {
  clearCachedPassword,
  fetchProgress,
  getCachedPassword,
  getSheetsUrl,
  writeProgress,
  WriteUnauthorizedError,
} from "./sync.ts";
import { isLoggedIn, reloadIfSwitchedElsewhere, subscribeAuth } from "./auth.ts";
import { mergeRepeats } from "./duplicateWords.ts";
import { packRows, unpackRows } from "./packRow.ts";
import { sameAs } from "./useVocab.ts";

const CACHE_KEY = "progress_cache_v2"; // packed (packRow.ts)
const PENDING_KEY = "progress_pending_v2";
// Before rows were packed. Other names, so an older version still open never reads packed rows.
const OLD_CACHE_KEY = "progress_cache_v1";
const OLD_PENDING_KEY = "progress_pending_v1";
const FLUSH_DELAY_MS = 1500;
const FLUSH_CHUNK = 200;
const STALE_RECONCILE_MS = 60_000;
const RETRY_AFTER_ERROR_MS = 30_000;
const LOAD_TIMEOUT_MS = 30_000;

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

// null if there is none, or it can't be read.
function load(key: string, read = unpackRows): Record<string, ProgressRow> | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? read(raw) : null;
  } catch {
    return null;
  }
}

// Browsers cap localStorage at about 5 MB. Shown by the sync button.
let storageFull = false;

function store(key: string, rows: Record<string, ProgressRow>) {
  if (reloadIfSwitchedElsewhere()) return true;
  try {
    localStorage.setItem(key, packRows(rows));
    return true;
  } catch {
    return false;
  }
}

function saveLocal(data: Record<string, ProgressRow>) {
  storageFull = !store(CACHE_KEY, data);
}

function savePending(): boolean {
  const saved = store(PENDING_KEY, Object.fromEntries(pendingWrites));
  if (!saved) storageFull = true;
  return saved;
}

const normalizeRow = normalizeProgressRow;

// A sheet can't lose a row, so an erased one is overwritten with this. The app never shows it: here
// it only waits to be sent, and is dropped when it is loaded. Fields left out would keep their old
// value in the sheet, so all of them are blanked.
const ERASED = "erased" as ProgressRow["status"];
const BLANK = { data: "", story_seen_count: 0, story_last_seen: "", cards_done: 0, sentences_done: 0 };
const isErased = (row: ProgressRow | undefined) => row?.status === ERASED;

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
    a.correct_count === b.correct_count &&
    a.story_seen_count === b.story_seen_count &&
    a.story_last_seen === b.story_last_seen &&
    (a.data ?? "") === (b.data ?? "")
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
      : {
          // Same write, but the sheet has no `data` column: keep ours.
          row:
            lt === st && local.data && !server.data
              ? { ...server, data: local.data }
              : server,
          localIsNewer: false,
        };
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

type Update = (prev: ProgressRow | null) => ProgressRow;

// Set from when the sheet starts loading until it has loaded, as this device
// may be behind it. Changes made meanwhile are then made again on top of any
// row the sheet has a newer version of. Saving waits for one try at loading,
// but goes ahead with what is here if that fails.
type Behind = {
  before: Record<string, ProgressRow>; // rows as they were at the start
  unsent: Set<string>; // changed before that: ours stay
  updates: Map<string, Update[]>;
};
let behind: Behind | null = null;

function startBehind(): Behind {
  return {
    before: { ...cache! }, // a copy: a batch changes the original
    unsent: new Set([...pendingWrites.keys(), ...inflightRows.keys()]),
    updates: new Map(),
  };
}

const savedAt = (row: ProgressRow | undefined) =>
  (row?.updated_at && Date.parse(row.updated_at)) || 0;

function redoOnNewerRows(
  { before, unsent, updates: made }: Behind,
  server: Record<string, ProgressRow>,
) {
  for (const [id, updates] of made) {
    if (unsent.has(id) || savedAt(server[id]) <= savedAt(before[id])) continue;
    const from: ProgressRow | null = isErased(server[id]) ? null : server[id];
    const redone = updates.reduce<ProgressRow | null>((row, update) => update(row), from)!;
    // A star is a choice, not a flip of whatever the sheet has.
    const starred = cache![id].starred;
    const chosen = starred !== (before[id]?.starred ?? false);
    pendingWrites.set(id, {
      ...redone,
      starred: chosen ? starred : redone.starred,
      updated_at: new Date().toISOString(),
    });
  }
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = window.setTimeout(() => reject(new Error("timed out")), ms);
    void work.then(resolve, reject).finally(() => window.clearTimeout(t));
  });
}

async function doReconcile(): Promise<void> {
  if (!isLoggedIn()) {
    cache = cache ?? {};
    return;
  }
  // Logging in as someone else while this loads: those rows are not theirs.
  let raw: Awaited<ReturnType<typeof fetchProgress>>;
  let url: string;
  do {
    url = getSheetsUrl();
    if (cache === null) initCache();
    behind ??= startBehind();
    raw = await withTimeout(fetchProgress(), LOAD_TIMEOUT_MS);
  } while (isLoggedIn() && getSheetsUrl() !== url);
  if (!isLoggedIn()) return;
  const serverNormalized: Record<string, ProgressRow> = {};
  for (const [id, row] of Object.entries(raw)) {
    const normalized = normalizeRow(row as Partial<ProgressRow>);
    serverNormalized[id] = { ...normalized, id, ...(isErased(row) ? { status: ERASED } : {}) };
  }
  if (behind) redoOnNewerRows(behind, serverNormalized);
  behind = null;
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
  // they represent user intent that hasn't been confirmed yet. Pending
  // last: a row in both was changed again after it was sent.
  for (const [id, row] of inflightRows) next[id] = row;
  for (const [id, row] of pendingWrites) next[id] = row;
  for (const id of allIds) if (isErased(next[id])) delete next[id];
  // Re-queue local-newer rows (minus anything already pending).
  for (const row of reRequeue) {
    if (!pendingWrites.has(row.id) && !inflightRows.has(row.id)) {
      pendingWrites.set(row.id, row);
    }
  }
  if (pendingWrites.size > 0) {
    savePending();
    scheduleFlush();
  }
  cache = next;
  saveLocal(next);
  lastReconcileAt = Date.now();
  lastError = null;
  const merged = mergeRepeats(next, sameAs);
  if (merged.length > 0)
    batchProgress(() => {
      for (const row of merged) updateProgress(row.id, () => row);
    });
  notify();
}

async function reconcile(): Promise<void> {
  if (reconcilePromise) return reconcilePromise;
  reconcilePromise = (async () => {
    try {
      await doReconcile();
    } catch (err) {
      // Rejected password: reopen the login popup, as for writes.
      if (err instanceof WriteUnauthorizedError) clearCachedPassword();
      lastError = err instanceof Error ? err : new Error(String(err));
      notify();
    } finally {
      reconcilePromise = null;
    }
  })();
  return reconcilePromise;
}

function scheduleFlush(delay = FLUSH_DELAY_MS) {
  if (flushTimer != null) window.clearTimeout(flushTimer);
  flushTimer = window.setTimeout(() => {
    void flushNow();
  }, delay);
}

async function doFlush(): Promise<void> {
  flushTimer = null;
  if (pendingWrites.size === 0) return;
  const pw = getCachedPassword();
  if (pw === null) return; // Not logged in; keep pending for after login.
  // Until nothing is left, so changes made while a chunk is being sent go
  // out too.
  const mine = inflightRows; // replaced when the account changes
  const switched = () => {
    if (inflightRows === mine) return false;
    if (pendingWrites.size > 0) scheduleFlush();
    return true;
  };
  while (pendingWrites.size > 0) {
    if (behind) {
      await reconcile();
      if (switched()) return;
      behind = null; // if it couldn't be loaded, what is here counts
    }
    const chunk = Array.from(pendingWrites.values()).slice(0, FLUSH_CHUNK);
    // Move chunk from pending → inflight so a concurrent reconcile
    // can't let the server copy win against a mid-flight write.
    for (const r of chunk) {
      inflightRows.set(r.id, r);
      pendingWrites.delete(r.id);
    }
    savePending();
    try {
      await writeProgress(chunk, pw);
      if (switched()) return;
      for (const r of chunk) inflightRows.delete(r.id);
      lastError = null;
    } catch (err) {
      if (switched()) return;
      for (const r of chunk) {
        inflightRows.delete(r.id);
        if (!pendingWrites.has(r.id)) pendingWrites.set(r.id, r);
      }
      savePending();
      if (err instanceof WriteUnauthorizedError) {
        // Rejected password: drop it so the login popup reopens. Pending
        // rows stay queued and flush after the next successful login.
        clearCachedPassword();
        lastError = err;
        notify();
        return;
      } else {
        lastError = err instanceof Error ? err : new Error(String(err));
        notify();
        scheduleFlush(RETRY_AFTER_ERROR_MS);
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
    if (!url || pw === null) return;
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

// After a (re)login, push anything queued while logged out and pull
// the new backend's snapshot.
if (typeof window !== "undefined") {
  let wasLoggedIn = isLoggedIn();
  subscribeAuth(() => {
    const now = isLoggedIn();
    if (now && !wasLoggedIn) {
      lastError = null;
      void syncProgressNow();
    }
    wasLoggedIn = now;
  });
}

// Initialize module state from localStorage once (lazily, on first
// access) so we never lose a pending write that outlived a page close.
function initCache() {
  if (cache !== null) return;
  const oldPending = load(OLD_PENDING_KEY, JSON.parse);
  const oldCache = load(OLD_CACHE_KEY, JSON.parse);
  cache = load(CACHE_KEY) ?? oldCache ?? {};
  pendingWrites = new Map(Object.entries(load(PENDING_KEY) ?? {}));
  for (const [id, row] of Object.entries(oldPending ?? {}))
    if (!pendingWrites.has(id) || savedAt(row) > savedAt(pendingWrites.get(id))) pendingWrites.set(id, row);
  // Pending writes override cache so UI shows latest intent on reload.
  for (const [id, row] of pendingWrites)
    if (isErased(row)) delete cache[id];
    else cache[id] = row;
  if (oldPending || oldCache) replaceOld();
  if (pendingWrites.size > 0) scheduleFlush();
}

// What isn't in the sheet yet goes first. The old copy makes room for the new one: both may not fit.
function replaceOld() {
  if (!savePending()) return;
  localStorage.removeItem(OLD_PENDING_KEY);
  localStorage.removeItem(OLD_CACHE_KEY);
  saveLocal(cache!);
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
  const next = { ...update(prev), updated_at: new Date().toISOString() };
  // It may be sent in place of what erases the old one.
  if (isErased(pendingWrites.get(id)) || isErased(inflightRows.get(id)))
    for (const [field, blank] of Object.entries(BLANK)) Object.assign(next, { [field]: next[field as keyof typeof BLANK] ?? blank });
  behind?.updates.set(id, [...(behind.updates.get(id) ?? []), update]);
  if (batching) {
    cache![id] = next;
    pendingWrites.set(id, next);
    return next;
  }
  // A new object, so memos keyed on the progress data notice the change.
  cache = { ...cache, [id]: next };
  pendingWrites.set(id, next);
  commit();
  return next;
}

function commit() {
  saveLocal(cache!);
  savePending();
  scheduleFlush();
  notify();
}

let batching = false;

// Run many updateProgress calls as one save. Each save rewrites every row,
// so thousands of separate ones freeze the page.
export function batchProgress(run: () => void): void {
  if (batching) return run();
  if (cache === null) initCache();
  cache = { ...cache };
  batching = true;
  try {
    run();
  } finally {
    batching = false;
    commit();
  }
}

// Remove rows here, in the sheet, and on other devices once they load it.
export function eraseProgress(ids: string[]): void {
  if (cache === null) initCache();
  cache = { ...cache };
  const updated_at = new Date().toISOString();
  for (const id of ids) {
    delete cache[id];
    behind?.updates.delete(id);
    pendingWrites.set(id, { ...normalizeRow({ id }), ...BLANK, status: ERASED, updated_at });
  }
  commit();
}

// Why the last try to load or send failed, or null.
export const syncError = (): Error | null => lastError;

export function getProgress(id: string): ProgressRow | null {
  if (cache === null) initCache();
  return cache![id] ?? null;
}

// For stores outside React: every row, and a call after each change.
export function getAllProgress(): Record<string, ProgressRow> {
  if (cache === null) initCache();
  return cache!;
}

export function subscribeProgress(fn: () => void): () => void {
  subs.add(fn);
  return () => void subs.delete(fn);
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

// Discard in-memory + pending state. Used on log out / profile switch
// so stale rows keyed to the previous
// backend don't get pushed to the new one. Callers should flushNow()
// before calling this if they want outstanding writes to land at the
// old target first.
export function resetProgressCache(): void {
  cache = {};
  pendingWrites = new Map();
  inflightRows = new Map();
  behind = null;
  lastReconcileAt = 0;
  lastError = null;
  try {
    for (const key of [CACHE_KEY, PENDING_KEY, OLD_CACHE_KEY, OLD_PENDING_KEY]) localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
  notify();
}

// Load the sheet and merge it in.
export const pullProgress = reconcile;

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
  storageFull: boolean; // changes last only until they are sent
};

export function useSyncStatus(): SyncStatus {
  const [, bump] = useState(0);

  if (cache === null) initCache();

  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    // Trigger initial reconcile in case nothing else did (feed-only
    // sessions don't call useProgress).
    if (lastReconcileAt === 0 && !reconcilePromise && isLoggedIn()) {
      void reconcile();
    }
    // On tab refocus after being hidden a while, re-sync.
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      const stale = Date.now() - lastReconcileAt > STALE_RECONCILE_MS;
      if (stale && !reconcilePromise && isLoggedIn()) {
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
    storageFull,
  };
}
