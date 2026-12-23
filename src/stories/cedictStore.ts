// Lazy-loaded CEDICT singleton. First call to `load()` fetches the
// ~11MB JSON (gzipped on the wire by GH Pages to ~2MB), parses, and
// keeps the Map in module memory for the session. Subsequent calls
// return the cached promise.
//
// We intentionally do NOT bundle cedict.json with the app JS; Vite's
// `?url` import emits it as a fingerprinted static asset and we fetch
// on demand so the home screen stays small. HTTP cache handles repeat
// visits.

import type { CedictEntry } from "../video/types.ts";
import cedictUrl from "../../data/cedict.json?url";

type CedictMap = Map<string, CedictEntry>;

let loadPromise: Promise<CedictMap> | null = null;
let ready: CedictMap | null = null;
let maxKeyLen = 0;
const subs = new Set<() => void>();

export function getCedictReady(): CedictMap | null {
  return ready;
}

export function getMaxKeyLen(): number {
  return maxKeyLen;
}

export function loadCedict(): Promise<CedictMap> {
  if (loadPromise) return loadPromise;
  loadPromise = fetch(cedictUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`cedict fetch failed: ${r.status}`);
      return r.json() as Promise<Record<string, CedictEntry>>;
    })
    .then((obj) => {
      const m: CedictMap = new Map();
      let longest = 0;
      for (const key in obj) {
        m.set(key, obj[key]);
        if (key.length > longest) longest = key.length;
      }
      ready = m;
      maxKeyLen = longest;
      for (const s of subs) s();
      return m;
    })
    .catch((e) => {
      loadPromise = null; // allow retry on next use
      throw e;
    });
  return loadPromise;
}

export function subscribeCedict(fn: () => void): () => void {
  subs.add(fn);
  return () => subs.delete(fn);
}
