// One-shot enrichment fetch, cached in module memory and mirrored to
// localStorage so a page reload is instant while a background GET
// reconciles.

import { useEffect, useState } from "react";
import type { Breakdown, Enrichment } from "./types.ts";
import { fetchEnrichment, hasSheetsUrl } from "./sync.ts";

type Row = { id: string; breakdown_json: string; updated_at: string };

export type EnrichmentEntry = {
  id: string;
  breakdown: Breakdown | null;
  updated_at: string;
};

const CACHE_KEY = "enrichment_cache_v1";

let cache: Record<string, EnrichmentEntry> | null = null;
let inflight: Promise<Record<string, EnrichmentEntry>> | null = null;
const subs = new Set<() => void>();

function parseRow(row: Row): EnrichmentEntry {
  let breakdown: Breakdown | null = null;
  try {
    if (row.breakdown_json) breakdown = JSON.parse(row.breakdown_json);
  } catch {
    /* ignore */
  }
  return { id: row.id, breakdown, updated_at: row.updated_at };
}

function loadLocal(): Record<string, EnrichmentEntry> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, EnrichmentEntry>;
  } catch {
    return {};
  }
}

function saveLocal(data: Record<string, EnrichmentEntry>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

async function reconcile(): Promise<Record<string, EnrichmentEntry>> {
  if (!hasSheetsUrl()) {
    cache = cache ?? {};
    return cache;
  }
  const raw = (await fetchEnrichment()) as unknown as Record<string, Row>;
  const next: Record<string, EnrichmentEntry> = {};
  for (const [id, row] of Object.entries(raw)) next[id] = parseRow(row);
  cache = next;
  saveLocal(next);
  for (const s of subs) s();
  return next;
}

export function useEnrichment(): {
  data: Record<string, EnrichmentEntry>;
  reloading: boolean;
} {
  const [, bump] = useState(0);
  const [reloading, setReloading] = useState(false);

  if (cache === null) cache = loadLocal();

  useEffect(() => {
    const notify = () => bump((n) => n + 1);
    subs.add(notify);
    if (!inflight) {
      setReloading(true);
      inflight = reconcile()
        .catch(() => cache ?? {})
        .finally(() => {
          inflight = null;
          setReloading(false);
        });
    }
    return () => {
      subs.delete(notify);
    };
  }, []);

  return { data: cache ?? {}, reloading };
}

// Convenience for a single-entry fetch.
export function useEnrichmentEntry(id: string | undefined): {
  entry: EnrichmentEntry | null;
  reloading: boolean;
} {
  const { data, reloading } = useEnrichment();
  return { entry: id ? (data[id] ?? null) : null, reloading };
}

// Keep the type export compatible with any other imports.
export type { Enrichment };
