// Which words the games draw from. Shared by every game, set on the Games
// page. Nothing chosen = every word studied so far.

import type { Progress, Vocab } from "../data/types.ts";

export type GameFilter = {
  statuses: ("learned" | "learning")[];
  starred: boolean; // narrows the rest; on its own, includes unstudied words
  levels: number[];
};

export const NO_FILTER: GameFilter = { statuses: [], starred: false, levels: [] };

export function wordsFor(filter: GameFilter, vocab: Vocab[], progress: Progress): Vocab[] {
  const { statuses, starred, levels } = filter;
  return vocab.filter((v) => {
    const row = progress[v.id];
    if (!row || (starred && !row.starred)) return false;
    if (levels.length > 0 && !levels.includes(v.hsk_level)) return false;
    if (statuses.length > 0) return statuses.some((s) => s === row.status);
    return starred || row.status !== "new";
  });
}
