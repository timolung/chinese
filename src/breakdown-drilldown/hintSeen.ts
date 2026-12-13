// First-session "hold a character" hint tracker. Kept in localStorage
// so it survives reloads but still fires once per browser.

import { useEffect, useState } from "react";

const KEY = "breakdown.drilldown.hintSeen.v1";

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return true;
  }
}

function write() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    /* ignore */
  }
}

export function useHintSeen(): {
  seen: boolean;
  markSeen: () => void;
} {
  const [seen, setSeen] = useState<boolean>(() => read());
  // Re-check on mount in case another tab set it.
  useEffect(() => {
    const current = read();
    if (current !== seen) setSeen(current);
  }, [seen]);
  return {
    seen,
    markSeen: () => {
      if (!read()) write();
      setSeen(true);
    },
  };
}
