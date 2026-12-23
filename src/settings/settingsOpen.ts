// Open/closed state for the Settings popup, so the nav (desktop and
// mobile) can open it without prop threading.

import { useEffect, useState } from "react";

let open = false;
const subs = new Set<() => void>();

function set(next: boolean) {
  open = next;
  for (const s of subs) s();
}

export const openSettings = () => set(true);
export const closeSettings = () => set(false);

export function useSettingsOpen(): boolean {
  const [, bump] = useState(0);
  useEffect(() => {
    const n = () => bump((x) => x + 1);
    subs.add(n);
    return () => void subs.delete(n);
  }, []);
  return open;
}
