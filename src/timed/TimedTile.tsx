// Games tile for the timed game.

import { useNavigate } from "react-router-dom";
import type { Vocab } from "../data/types.ts";
import { readyAnswerSound } from "../feedback/answerSound.ts";
import { HighScore } from "../games/HighScore.tsx";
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
      aside={<HighScore game="timed" />}
      onClick={() => {
        readyAnswerSound(); // the first word may land before a tap
        navigate("/review/games/timed");
      }}
    />
  );
}
