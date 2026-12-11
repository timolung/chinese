import { useCallback, useEffect, useMemo, useRef, useState } from "react";

// Persists the owner's current feed scroll position so leaving and
// coming back resumes where they stopped. If the feed's id list
// changes (a refresh added or pruned videos), the saved position is
// treated as stale and reset to 0.
//
// All localStorage access is wrapped in try/catch — a corrupted or
// quota-exceeded store never breaks the feed.

const KEY = "feed.position.v1";

type Stored = {
  ids_hash: string;
  idx: number;
  updated_at: string;
};

function safeRead(): Stored | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Stored>;
    if (
      typeof parsed?.ids_hash !== "string" ||
      typeof parsed?.idx !== "number" ||
      !Number.isFinite(parsed.idx) ||
      parsed.idx < 0
    ) {
      return null;
    }
    return {
      ids_hash: parsed.ids_hash,
      idx: Math.floor(parsed.idx),
      updated_at: typeof parsed.updated_at === "string" ? parsed.updated_at : "",
    };
  } catch {
    return null;
  }
}

function safeWrite(s: Stored) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // quota, private-mode, etc. — silently skip
  }
}

function safeClear() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

function hashIds(ids: readonly string[]): string {
  // Order-sensitive on purpose: if the feed order shifts (newest-
  // first after a refresh), position is reset.
  // Keep the hash cheap: length + joined ids. 50 * ~15 chars = ~750B.
  return `${ids.length}:${ids.join(",")}`;
}

export function useFeedPosition(ids: readonly string[]): {
  initialIdx: number;
  savePosition: (idx: number) => void;
} {
  const idsHash = useMemo(() => hashIds(ids), [ids]);
  const didResolveRef = useRef(false);
  const [initialIdx, setInitialIdx] = useState(0);

  useEffect(() => {
    if (didResolveRef.current) return;
    didResolveRef.current = true;

    if (ids.length === 0) {
      setInitialIdx(0);
      return;
    }

    const stored = safeRead();
    if (!stored || stored.ids_hash !== idsHash) {
      // Feed was reseeded or no prior state. Reset.
      if (stored) safeClear();
      setInitialIdx(0);
      return;
    }

    // Clamp to current bounds in case something odd happened.
    const clamped = Math.min(Math.max(0, stored.idx), ids.length - 1);
    setInitialIdx(clamped);
  }, [idsHash, ids.length]);

  const savePosition = useCallback(
    (idx: number) => {
      if (ids.length === 0) return;
      if (!Number.isFinite(idx) || idx < 0) return;
      const clamped = Math.min(Math.floor(idx), ids.length - 1);
      safeWrite({
        ids_hash: idsHash,
        idx: clamped,
        updated_at: new Date().toISOString(),
      });
    },
    [idsHash, ids.length],
  );

  return { initialIdx, savePosition };
}
