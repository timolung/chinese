// The pairs, in one synced progress row.

import { useMemo } from "react";
import { changeData, readData } from "../data/rowData.ts";
import { localDateKey } from "../data/streak.ts";
import type { Progress } from "../data/types.ts";
import { useProgress } from "../data/useProgress.ts";
import { answered, dueOn, noted, type MixUp, type Pair } from "./pairs.ts";

const ID = "mixups";
type Saved = { pairs?: Pair[] };

const change = (to: (pairs: Pair[]) => Pair[]) =>
  changeData<Saved>(ID, (saved) => ({ pairs: to(saved?.pairs ?? []) }));

export const allPairs = (progress: Progress): Pair[] => readData<Saved>(progress[ID])?.pairs ?? [];
export const duePairs = (progress: Progress): Pair[] => dueOn(allPairs(progress), localDateKey());

export function noteMixUps(mixUps: MixUp[]): void {
  if (mixUps.length > 0) change((pairs) => noted(pairs, mixUps, localDateKey()));
}

export const answerMixUp = (pair: Pair, right: boolean): void =>
  change((pairs) => answered(pairs, pair, right, localDateKey()));

export function useMixUps(): { all: Pair[]; due: Pair[] } {
  const { data } = useProgress();
  return useMemo(() => ({ all: allPairs(data), due: duePairs(data) }), [data]);
}
