// Timed game: pick each falling word's meaning before it lands.

import { Navigate, useNavigate } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { getAnswerIn } from "../games/answerIn.tsx";
import { useGameFilter } from "../games/useGameFilter.ts";
import { hasWon, startGame } from "../timed/game.ts";
import { Review } from "../timed/Review.tsx";
import { TimedRound } from "../timed/TimedRound.tsx";
import { BackLink } from "../ui/BackLink.tsx";

export function TimedGame() {
  const navigate = useNavigate();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const { words } = useGameFilter();
  return (
    <TimedRound
      start={() => startGame(words, vocab, progress, getAnswerIn("english"))}
      leave={<BackLink to="/review/games" label="Games" />}
      tooFew={<Navigate to="/review/games" replace />}
      end={({ game, newHigh, again }) => (
        <Review
          answers={game.answers}
          won={hasWon(game)}
          newHigh={newHigh}
          onAgain={again}
          onBack={() => navigate("/review/games")}
        />
      )}
    />
  );
}
