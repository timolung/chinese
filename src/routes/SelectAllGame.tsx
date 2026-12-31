// Select all: tap every word that fits. The game lives only on this page, and
// results never touch flashcard scheduling.

import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { recordActivity } from "../data/activity.ts";
import type { Vocab } from "../data/types.ts";
import { useProgress } from "../data/useProgress.ts";
import { newStreak } from "../feedback/answerSound.ts";
import { wakeAudio } from "../feedback/audio.ts";
import { GameEnd } from "../games/GameEnd.tsx";
import { LivesLeft } from "../games/LivesLeft.tsx";
import { gameRecord, isNewHigh, recordAnswer, totalMs } from "../games/scores.ts";
import { speakAnswer } from "../games/sound.tsx";
import { inARow } from "../games/streak/inARow.ts";
import { Streak } from "../games/streak/Streak.tsx";
import { useGameFilter } from "../games/useGameFilter.ts";
import { useGameMusic } from "../games/useGameMusic.ts";
import { ExitPanda } from "../panda/ExitPanda.tsx";
import { livesLeft, rightCount, type Answer } from "../select-all/game.ts";
import { Results } from "../select-all/Results.tsx";
import { nextRound, studied, type Data } from "../select-all/rounds.ts";
import { RoundView } from "../select-all/RoundView.tsx";
import { useRoundData } from "../select-all/useRoundData.ts";
import { BackLink } from "../ui/BackLink.tsx";

export function SelectAllGame() {
  const { words } = useGameFilter();
  const data = useRoundData();
  const { data: progress } = useProgress();
  const [game, setGame] = useState(0);
  // The words as they were when the page opened: a sync doesn't change them.
  const [pool] = useState(() => studied(words, progress));
  if (!data) return <p className="text-sm text-text-dim">Loading…</p>;
  return <Game key={game} pool={pool} data={data} onAgain={() => setGame(game + 1)} />;
}

function Game({ pool, data, onAgain }: { pool: Vocab[]; data: Data; onAgain: () => void }) {
  const navigate = useNavigate();
  const { data: progress } = useProgress();
  const [before] = useState(() => gameRecord(progress, "selectAll").score); // to beat
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [round, setRound] = useState(() => nextRound(pool, data, Math.random, []));
  const shownAt = useRef(0);
  const [first] = useState(round);

  useEffect(newStreak, []);
  useEffect(() => {
    shownAt.current = performance.now();
    window.scrollTo(0, 0);
  }, [round]);

  const lives = livesLeft(answers);
  useGameMusic(round !== null && lives > 0, () => Math.min(1, rightCount(answers) / 20));

  if (!first) return <Navigate to="/review/games" replace />;
  const ending = (
    <GameEnd
      end={lives === 0 ? "gameOver" : round ? null : "completed"}
      lastRight={answers.at(-1)?.right ?? null}
    />
  );
  if (!round)
    return (
      <>
        {ending}
        <Results
          answers={answers}
          newHigh={isNewHigh(rightCount(answers), before)}
          onAgain={() => {
            wakeAudio();
            onAgain();
          }}
          onDone={() => navigate("/review/games")}
        />
      </>
    );

  return (
    <>
      {ending}
      <div className="session-viewport flex flex-col gap-3 pt-3">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <ExitPanda><BackLink to="/review/games" label="Games" /></ExitPanda>
          <span className="relative text-sm tabular-nums text-text-muted">
            <span>{rightCount(answers)} right</span>
            <Streak row={inARow(answers.map((a) => a.right))} beside />
          </span>
          <LivesLeft left={lives} />
        </div>
        <RoundView
          key={round.kind + round.target}
          round={round}
          onCheck={(right) => {
            const next = [...answers, { round, right, ms: performance.now() - shownAt.current }];
            setAnswers(next);
            recordActivity("drill");
            speakAnswer(round.word.simplified, right, false, livesLeft(next) === 0);
            recordAnswer("selectAll", next.map((a) => a.round.word), rightCount(next), totalMs(next));
          }}
          onNext={() =>
            setRound(lives === 0 ? null : nextRound(pool, data, Math.random, answers.map((a) => a.round)))
          }
        />
      </div>
    </>
  );
}
