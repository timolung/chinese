// Something picked at random, kept for as long as the key stays the same.

import { useRef } from "react";

export function usePicked<T>(): (key: string, pick: () => T | null) => T | null {
  const last = useRef<{ key: string; item: T | null }>(null);
  return (key, pick) => {
    if (last.current?.key !== key) last.current = { key, item: pick() };
    return last.current.item;
  };
}
