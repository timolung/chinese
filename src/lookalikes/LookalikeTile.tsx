// Games tile for the look-alike game.

import { useNavigate } from "react-router-dom";
import type { Vocab } from "../data/types.ts";
import { wakeAudio } from "../feedback/audio.ts";
import { useAnswerIn } from "../games/answerIn.tsx";
import { HighScore } from "../games/HighScore.tsx";
import { allowSpeakQuestion } from "../games/sound.tsx";
import { ModeCard } from "../review/ModeCard.tsx";
import { BONUS_MS, MIN_QUESTIONS, RIGHT_PER_BONUS, RIGHT_PER_LIFE } from "./round.ts";
import { useDeck } from "./useDeck.ts";

export function LookalikeTile({ words }: { words: Vocab[] }) {
  const navigate = useNavigate();
  const deck = useDeck(words, useAnswerIn("chinese"));
  const enough = deck && words.length >= MIN_QUESTIONS;
  return (
    <ModeCard
      title="Look-alikes"
      hint={
        enough === null
          ? "Loading…"
          : enough
            ? `Tell characters like 请 and 情 apart. One minute and three lives: every ${RIGHT_PER_BONUS} right adds ${BONUS_MS / 1000} seconds, every ${RIGHT_PER_LIFE} gives a life back`
            : `Needs at least ${MIN_QUESTIONS} words`
      }
      disabled={!enough}
      aside={<HighScore game="lookalikes" />}
      onClick={() => {
        wakeAudio();
        allowSpeakQuestion();
        navigate("/review/games/lookalikes");
      }}
    />
  );
}
