// Enrichment (word breakdowns) from the static data/enrichment.json.
// Emitted as a fingerprinted asset via `?url` and fetched once on first
// use, so it stays out of the app bundle; the browser HTTP cache makes
// reloads cheap.

import { useEffect, useState } from "react";
import enrichmentUrl from "../../data/enrichment.json?url";
import type { Breakdown, Enrichment } from "./types.ts";

export type EnrichmentEntry = {
  id: string;
  breakdown: Breakdown | null;
  updated_at: string;
};

// Pre-migration localStorage mirror of the sheet; free the space.
const LEGACY_CACHE_KEY = "enrichment_cache_v1";

let cache: Record<string, EnrichmentEntry> | null = null;
let inflight: Promise<void> | null = null;
const subs = new Set<() => void>();

async function load(): Promise<void> {
  try {
    localStorage.removeItem(LEGACY_CACHE_KEY);
  } catch {
    /* ignore */
  }
  const resp = await fetch(enrichmentUrl);
  const raw = (await resp.json()) as Record<string, Breakdown>;
  const next: Record<string, EnrichmentEntry> = {};
  for (const [id, breakdown] of Object.entries(raw)) {
    next[id] = { id, breakdown, updated_at: "" };
  }
  cache = next;
  for (const s of subs) s();
}

export function useEnrichment(): {
  data: Record<string, EnrichmentEntry>;
  reloading: boolean;
} {
  const [, bump] = useState(0);

  useEffect(() => {
    const notify = () => bump((n) => n + 1);
    subs.add(notify);
    if (cache === null && !inflight) {
      inflight = load()
        .catch(() => {
          inflight = null; // allow a retry on next mount
        });
    }
    return () => {
      subs.delete(notify);
    };
  }, []);

  return { data: cache ?? {}, reloading: cache === null };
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
