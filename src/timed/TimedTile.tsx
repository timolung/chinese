// Games tile for the timed game.

import { useNavigate } from "react-router-dom";
import type { Vocab } from "../data/types.ts";
import { ModeCard } from "../review/ModeCard.tsx";
import { MIN_WORDS } from "./game.ts";

export function TimedTile({ words }: { words: Vocab[] }) {
  const navigate = useNavigate();
  const enough = words.length >= MIN_WORDS;
  return (
    <ModeCard
      title="Timed"
      hint={
        enough
          ? "Pick the answer before the word lands. Three lives, and one back for every 50 right"
          : `Needs at least ${MIN_WORDS} words`
      }
      disabled={!enough}
      onClick={() => navigate("/review/games/timed")}
    />
  );
}
