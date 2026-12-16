// Shared session-size setting for practice modes (learned,
// starred-all, learning). Does NOT affect SM-2 scheduled modes
// (due, learn-new, section). Singleton + notify pattern.

import { useEffect, useState } from "react";

export type SessionSize = number | "all";

const KEY = "review.practiceSessionSize.v1";
const DEFAULT: SessionSize = 20;

let state: SessionSize | null = null;
const subs = new Set<() => void>();

function load(): SessionSize {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    if (raw === "all") return "all";
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

function save(v: SessionSize) {
  try {
    localStorage.setItem(KEY, String(v));
  } catch {
    /* ignore */
  }
}

function ensure(): SessionSize {
  if (state === null) state = load();
  return state;
}

function notify() {
  for (const s of subs) s();
}

export function limitFor(size: SessionSize): number {
  return size === "all" ? Infinity : size;
}

export function useSessionSize(): {
  size: SessionSize;
  setSize: (next: SessionSize) => void;
} {
  const [, bump] = useState(0);
  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    return () => void subs.delete(n);
  }, []);

  return {
    size: ensure(),
    setSize: (next) => {
      state = next;
      save(next);
      notify();
    },
  };
}
