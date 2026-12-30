// Games tile for Select all.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { Vocab } from "../data/types.ts";
import { wakeAudio } from "../feedback/audio.ts";
import { HighScore } from "../games/HighScore.tsx";
import { ModeCard } from "../review/ModeCard.tsx";
import { RIGHT_PER_LIFE } from "./game.ts";
import { nextRound } from "./rounds.ts";
import { useRoundData } from "./useRoundData.ts";

export function SelectAllTile({ words }: { words: Vocab[] }) {
  const navigate = useNavigate();
  const data = useRoundData();
  const enough = useMemo(() => data && nextRound(words, data, Math.random, []) !== null, [words, data]);
  return (
    <ModeCard
      title="Select all"
      hint={
        enough === null
          ? "Loading…"
          : enough
            ? `Tap every word that sounds the same or is close in meaning, or every way to say one. No clock. Three lives, and one back for every ${RIGHT_PER_LIFE} right`
            : "Needs more words that sound the same or are close in meaning"
      }
      disabled={!enough}
      aside={<HighScore game="selectAll" />}
      onClick={() => {
        wakeAudio();
        navigate("/review/games/select-all");
      }}
    />
  );
}
