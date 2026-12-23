// Where you are in a story and what you looked up: one synced row each,
// "reading:<story id>". Separate from the story's own "story:" row, whose
// presence means it has been read.

import { changeData, readData } from "../data/rowData.ts";
import type { ProgressRow } from "../data/types.ts";
import type { Saved } from "./lookups.ts";

export type Reading = {
  part?: number; // open part of a long story
  lookups?: Saved;
};

export const readingId = (storyId: string) => `reading:${storyId}`;

export const readingOf = (row: ProgressRow | null | undefined): Reading =>
  readData<Reading>(row) ?? {};

export function updateReading(storyId: string, change: (r: Reading) => Reading) {
  changeData<Reading>(readingId(storyId), (r) => change(r ?? {}));
}
