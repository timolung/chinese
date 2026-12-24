// The records on a game's tile. Nothing until there is a score.

import { seconds, useGameRecord, type GameName } from "./scores.ts";

export function HighScore({ game }: { game: GameName }) {
  const { score, avg } = useGameRecord(game);
  if (score === 0) return null;
  return (
    <>
      <div className="text-xs uppercase tracking-wide text-text-dim">High score</div>
      <div className="font-display text-2xl font-medium tabular-nums text-text">{score}</div>
      {avg > 0 ? (
        <div className="text-xs tabular-nums text-text-muted">{seconds(avg)} avg</div>
      ) : null}
    </>
  );
}
