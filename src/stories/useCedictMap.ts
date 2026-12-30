// All of CC-CEDICT, for looking through it rather than up in it. Loaded once `on`.

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { getCedictReady, loadCedict, subscribeCedict } from "./cedictStore.ts";

export function useCedictMap(on: boolean) {
  const map = useSyncExternalStore(subscribeCedict, getCedictReady);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    loadCedict().catch(() => setFailed(true));
  }, []);
  useEffect(() => {
    if (on) load();
  }, [on, load]);
  return { map: on ? map : null, failed, retry: load };
}
