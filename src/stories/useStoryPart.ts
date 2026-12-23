// Which part of a long story is open. Remembered per story on this device.

import { useState } from "react";

const KEY = "stories.part.v1";

function load(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

export function useStoryPart(id: string, count: number) {
  const [parts, setParts] = useState(load);
  const part = Math.min(parts[id] ?? 0, count - 1);
  const goTo = (next: number) => {
    const all = { ...load(), [id]: next };
    setParts(all);
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      /* not saved */
    }
    window.scrollTo(0, 0);
  };
  return { part, goTo };
}
