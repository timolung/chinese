// Factory for a persisted numeric size setting (localStorage +
// singleton + notify), used by sentence session size.

import { useEffect, useState } from "react";

export function createSizeSetting(key: string, def: number, allowed: number[]) {
  let state: number | null = null;
  const subs = new Set<() => void>();

  function load(): number {
    try {
      const n = Number(localStorage.getItem(key));
      return allowed.includes(n) ? n : def;
    } catch {
      return def;
    }
  }

  return function useSize(): { size: number; setSize: (n: number) => void } {
    const [, bump] = useState(0);
    useEffect(() => {
      const n = () => bump((x) => x + 1);
      subs.add(n);
      return () => void subs.delete(n);
    }, []);
    if (state === null) state = load();
    return {
      size: state,
      setSize: (next) => {
        state = next;
        try {
          localStorage.setItem(key, String(next));
        } catch {
          /* ignore */
        }
        for (const s of subs) s();
      },
    };
  };
}

// "Learn N new" batch size (fixed; the session end screen offers another batch).
export const NEW_BATCH = 5;

export const SENTENCE_SIZES = [5, 10, 15, 20, 25, 30];
export const useSentenceSize = createSizeSetting("sentences.sessionSize.v1", 10, SENTENCE_SIZES);
