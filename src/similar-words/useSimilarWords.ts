// Sets of easily mixed-up words from the static data/similar-words.json,
// fetched once on first use.

import { useEffect, useState } from "react";
import url from "../../data/similar-words.json?url";

// `use` says when to use the word; zh / en is a real sentence showing it.
export type SimilarWord = { w: string; use: string; zh?: string; en?: string };

let cache: Map<string, SimilarWord[][]> | null = null;
let inflight: Promise<void> | null = null;

async function load(): Promise<void> {
  const sets = (await (await fetch(url)).json()) as SimilarWord[][];
  const byWord = new Map<string, SimilarWord[][]>();
  for (const set of sets) {
    for (const { w } of set) byWord.set(w, [...(byWord.get(w) ?? []), set]);
  }
  cache = byWord;
}

const NONE: SimilarWord[][] = [];

// The sets this word is in; none until loaded.
export function useSimilarWords(word: string): SimilarWord[][] {
  const [, bump] = useState(0);
  useEffect(() => {
    if (cache) return;
    let live = true;
    inflight ??= load().catch(() => {
      inflight = null; // allow a retry on next mount
    });
    void inflight.then(() => live && bump((n) => n + 1));
    return () => {
      live = false;
    };
  }, []);
  return cache?.get(word) ?? NONE;
}

// The words this one is mixed up with, without itself.
export function useOtherWords(word: string): string[] {
  const words = new Set(useSimilarWords(word).flat().map((x) => x.w));
  words.delete(word);
  return [...words];
}
