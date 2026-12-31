// The meanings had, by meaningKey. The same set until one is added.

import { useMemo } from "react";
import { EXTRAS, type Extras } from "../data/extrasStore.ts";
import { useProgress } from "../data/useProgress.ts";
import { withRenamed } from "./meaningsHad.ts";

export function useMeaningsHad(): Set<string> {
  const text = useProgress().data[EXTRAS]?.data;
  return useMemo(() => {
    const saved: Extras = text ? JSON.parse(text) : {};
    return withRenamed(saved.meanings ?? []);
  }, [text]);
}
