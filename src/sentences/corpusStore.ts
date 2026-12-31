// Lazy sentence-corpus singleton (same pattern as stories/cedictStore).
// The JSON is emitted as a fingerprinted asset and fetched on demand or
// on idle prefetch, never bundled into app JS.

import corpusUrl from "../../data/sentence-corpus.json?url";
import adaptedUrl from "../../data/sentences-adapted.json?url";
import firstUrl from "../../data/sentences-first.json?url";
import moreUrl from "../../data/sentences-more.json?url";
import tatoebaUrl from "../../data/sentences-tatoeba.json?url";
import wiktionaryUrl from "../../data/sentences-wiktionary.json?url";
import { DOTTED, inText } from "./inText.ts";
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

// srcRef is the first file's: only its sentences have recordings.
function index(files: SentenceCorpusFile[]): Corpus {
  const byId = new Map<string, Sentence>();
  const byWord = new Map<string, Sentence[]>();
  const byGrammar = new Map<string, Sentence[]>();
  for (const s of files.flatMap((f) => f.sentences)) {
    byId.set(s.id, s);
    for (const w of new Set(s.tok)) push(byWord, w, s);
    for (const g of s.g) push(byGrammar, g, s);
  }
  for (const word of DOTTED) {
    const list = byWord.get(inText(word));
    if (list) byWord.set(word, list);
  }
  return { srcRef: files[0].src_ref, byId, byWord, byGrammar };
}

export function getCorpusReady(): Corpus | null {
  return ready;
}

async function fetchFile(url: string): Promise<SentenceCorpusFile> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`sentence corpus fetch failed: ${r.status}`);
  return r.json();
}

export function loadCorpus(): Promise<Corpus> {
  if (loadPromise) return loadPromise;
  loadPromise = Promise.all([corpusUrl, tatoebaUrl, wiktionaryUrl, adaptedUrl, firstUrl, moreUrl].map(fetchFile))
    .then((files) => {
      ready = index(files);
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
