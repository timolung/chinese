// Scores a word against the search box, counting its other readings too,
// so "grow" still finds 长 (zhǎng) and "de" finds 地.

import { useCallback } from "react";
import type { Vocab } from "../data/types.ts";
import { useWordReadings } from "../word-card/useWordReadings.ts";
import { scoreQuery } from "./search.ts";

export function useWordSearch(q: string): (v: Vocab) => number {
  const readings = useWordReadings();
  return useCallback(
    (v) =>
      Math.max(
        scoreQuery(v, q),
        ...(readings?.[v.simplified] ?? []).map((r) => scoreQuery({ ...v, ...r }, q)),
      ),
    [q, readings],
  );
}
