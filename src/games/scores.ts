// The records in each game: the best score, and the best average time per right
// answer. One synced progress row per game, "game:<name>", plus one per HSK
// level, "game:<name>:<level>", for games where only words of that level and up
// came up.
// The score is in correct_count, the times in `data`.

import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import { readData } from "../data/rowData.ts";
import type { Progress, ProgressRow, Vocab } from "../data/types.ts";
import { getProgress, updateProgress, useProgress } from "../data/useProgress.ts";

export type GameName = "timed" | "lookalikes" | "selectAll";
// Look-alikes had no time limit at first; those scores don't compare.
const ROWS: Record<GameName, string> = {
  timed: "game:timed",
  lookalikes: "game:lookalikes-1m",
  selectAll: "game:select-all",
};
export const recordRow = (game: GameName, level?: number | null) =>
  level ? `${ROWS[game]}:${level}` : ROWS[game];

// In milliseconds; 0 = none yet. `ms` is the time taken to reach the score.
// Scores from before times were kept have none.
export type GameRecord = { score: number; ms: number; avg: number };

// Fewer right than this and an average is luck.
export const MIN_RIGHT_FOR_SPEED = 10;

export const averageMs = (ms: number, right: number) => Math.round(ms / right);
export const totalMs = (answers: { ms: number }[]) =>
  Math.round(answers.reduce((n, a) => n + a.ms, 0));
export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

// The level a game counts for: the lowest one among the words asked so far, not
// all it could have asked, or one easy word among hundreds would decide it.
// null = no words.
export const levelOf = (words: Vocab[]): number | null =>
  words.length > 0 ? words.reduce((low, w) => Math.min(low, w.hsk_level), Infinity) : null;

function recordIn(row: ProgressRow | null | undefined): GameRecord {
  const { ms = 0, avg = 0 } = readData<Partial<GameRecord>>(row) ?? {};
  return { score: row?.correct_count ?? 0, ms, avg };
}

// `before`: the high score when the game started, as every answer saves it. The
// first game has nothing to beat.
export const isNewHigh = (score: number, before: number): boolean => before > 0 && score > before;

const faster = (ms: number, best: number) => ms > 0 && (best === 0 || ms < best);

const save = (id: string, { score, ms, avg }: GameRecord) =>
  updateProgress(id, (prev) => ({
    ...(prev ?? normalizeProgressRow({ id })),
    correct_count: score,
    data: JSON.stringify({ ms, avg }),
  }));

// `better` returns the record it was given when there is nothing to improve.
function improve(
  game: GameName,
  level: number | null,
  better: (best: GameRecord) => GameRecord,
): void {
  const ids = [recordRow(game), ...(level ? [recordRow(game, level)] : [])];
  for (const id of ids) {
    const best = recordIn(getProgress(id));
    if (better(best) === best) continue;
    save(id, better(best));
  }
}

// After every answer, so leaving a game early still counts.
export function recordScore(
  game: GameName,
  score: number,
  { ms = 0, level = null }: { ms?: number; level?: number | null } = {},
): void {
  if (score === 0) return;
  improve(game, level, (best) =>
    score > best.score || (score === best.score && faster(ms, best.ms))
      ? { ...best, score, ms }
      : best,
  );
}

// The game being played: the level of the words asked so far, that level's record
// before the game, and what the game has made of it.
let playing: { level: number; before: GameRecord; mine: GameRecord | null } | null = null;

// Called after every answer with the target words asked so far, never the wrong
// choices. An easier word moves the whole game to its level, so what it had
// recorded for the harder one is taken back.
export function recordAnswer(game: GameName, asked: Vocab[], score: number, ms: number): void {
  const level = levelOf(asked);
  if (!level) return;
  const record = (of: number) => recordIn(getProgress(recordRow(game, of)));
  const same = (a: GameRecord, b: GameRecord) => a.score === b.score && a.ms === b.ms;
  if (asked.length === 1) playing = null; // a new game
  if (playing?.level !== level) {
    // Unless a sync has brought in another device's record since.
    if (playing?.mine && same(record(playing.level), playing.mine))
      save(recordRow(game, playing.level), playing.before);
    playing = { level, before: record(level), mine: null };
  }
  recordScore(game, score, { ms, level });
  if (same(record(level), { score, ms, avg: 0 })) playing.mine = record(level);
}

// Called once a game has ended, so nobody stops while the average looks good.
export function recordSpeed(
  game: GameName,
  { ms, right, level = null }: { ms: number; right: number; level?: number | null },
): void {
  if (right < MIN_RIGHT_FOR_SPEED) return;
  const avg = averageMs(ms, right);
  improve(game, level, (best) => (faster(avg, best.avg) ? { ...best, avg } : best));
}

export function useGameRecord(game: GameName): GameRecord {
  const { data } = useProgress();
  return gameRecord(data, game);
}

// Overall, or with words of one HSK level and up.
export const gameRecord = (progress: Progress, game: GameName, level?: number): GameRecord =>
  recordIn(progress[recordRow(game, level)]);
