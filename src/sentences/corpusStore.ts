// Lazy sentence-corpus singleton (same pattern as stories/cedictStore).
// The JSON is emitted as a fingerprinted asset and fetched on demand or
// on idle prefetch, never bundled into app JS.

import corpusUrl from "../../data/sentence-corpus.json?url";
import type { Sentence, SentenceCorpusFile } from "./types.ts";

export type Corpus = {
  srcRef: string;
  byId: Map<string, Sentence>;
  byWord: Map<string, Sentence[]>;
  byGrammar: Map<string, Sentence[]>;
};

let loadPromise: Promise<Corpus> | null = null;
let ready: Corpus | null = null;
const subs = new Set<() => void>();

function push<K>(m: Map<K, Sentence[]>, k: K, s: Sentence) {
  const list = m.get(k);
  if (list) list.push(s);
  else m.set(k, [s]);
}

function index(file: SentenceCorpusFile): Corpus {
  const byId = new Map<string, Sentence>();
  const byWord = new Map<string, Sentence[]>();
  const byGrammar = new Map<string, Sentence[]>();
  for (const s of file.sentences) {
    byId.set(s.id, s);
    for (const w of new Set(s.tok)) push(byWord, w, s);
    for (const g of s.g) push(byGrammar, g, s);
  }
  return { srcRef: file.src_ref, byId, byWord, byGrammar };
}

export function getCorpusReady(): Corpus | null {
  return ready;
}

export function loadCorpus(): Promise<Corpus> {
  if (loadPromise) return loadPromise;
  loadPromise = fetch(corpusUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`sentence corpus fetch failed: ${r.status}`);
      return r.json() as Promise<SentenceCorpusFile>;
    })
    .then((file) => {
      ready = index(file);
      for (const fn of subs) fn();
      return ready;
    })
    .catch((e) => {
      loadPromise = null; // allow retry on next use
      throw e;
    });
  return loadPromise;
}

export function subscribeCorpus(fn: () => void): () => void {
  subs.add(fn);
  return () => subs.delete(fn);
}

// Kick off the fetch after first paint so it never competes with the
// initial render. Safe to call more than once.
export function prefetchCorpusOnIdle(): void {
  if (typeof window === "undefined") return;
  const go = () => void loadCorpus().catch(() => {});
  const ric = (
    window as Window & { requestIdleCallback?: (cb: () => void) => void }
  ).requestIdleCallback;
  if (ric) ric(go);
  else setTimeout(go, 2000);
}
