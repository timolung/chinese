// Look-alike drill: how many similar characters can you tell apart before the
// time is up? The round lives only on this page, and results never touch
// flashcard scheduling.

import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { recordActivity } from "../data/activity.ts";
import { useProgress } from "../data/useProgress.ts";
import { newStreak } from "../feedback/answerSound.ts";
import { wakeAudio } from "../feedback/audio.ts";
import { getAnswerIn } from "../games/answerIn.tsx";
import { useEarnedLabel } from "../games/EarnedLabel.tsx";
import { GameEnd } from "../games/GameEnd.tsx";
import { LivesLeft } from "../games/LivesLeft.tsx";
import { gameRecord, isNewHigh, levelOf, recordAnswer, recordSpeed } from "../games/scores.ts";
import { speakAnswer, speakQuestion } from "../games/sound.tsx";
import { inARow } from "../games/streak/inARow.ts";
import { useGameFilter } from "../games/useGameFilter.ts";
import { useGameMusic } from "../games/useGameMusic.ts";
import { Clock } from "../lookalikes/Clock.tsx";
import { QuestionCard } from "../lookalikes/QuestionCard.tsx";
import { Recap } from "../lookalikes/Recap.tsx";
import { answer, earnedSince, hasEnded, isOver, isRight, livesLeft, MISS_MS, msEarned, msLeft, msTaken, next, paceOf, prizeOf, prizeWon, rightCount, startRound, type Deck } from "../lookalikes/round.ts";
import { useDeck } from "../lookalikes/useDeck.ts";
import { alike } from "../mix-ups/pairs.ts";
import { noteMixUps } from "../mix-ups/store.ts";
import { ExitPanda } from "../panda/ExitPanda.tsx";
import { BackLink } from "../ui/BackLink.tsx";

// To see that it was right; the clock stops. A touch longer when it earned
// something, so that is fading by the time the next choices come up under it.
const RIGHT_PAUSE = 250;
const EARNED_PAUSE = 1000; // long enough to see it shine; the clock is stopped

export function LookalikeSession() {
  const { words } = useGameFilter();
  const [answerIn] = useState(() => getAnswerIn("chinese"));
  const deck = useDeck(words, answerIn);
  return deck ? <Session deck={deck} /> : null; // null: a moment of loading
}

function Session({ deck }: { deck: Deck }) {
  const navigate = useNavigate();
  const { data: progress } = useProgress();
  const [round, setRound] = useState(() => startRound(deck));
  const [before, setBefore] = useState(() => gameRecord(progress, "lookalikes").score); // to beat
  const shownAt = useRef(0); // when the question appeared
  const { earnedLabel, showEarned } = useEarnedLabel();
  const words = useMemo(() => new Map(deck.vocab.map((v) => [v.simplified, v])), [deck.vocab]);
  const question = round?.questions[round.index];
  const last = round?.answers[round.index] ?? null; // the answer to it
  const picked = last?.picked ?? null;
  const missed = last !== null && last.picked !== last.question.answer;

  useEffect(newStreak, []);

  // Speaking the prompt is a Chinese-answer setting.
  const aloud = question && !deck.meaning && !isOver(round) ? question.word.simplified : null;
  useEffect(() => {
    shownAt.current = performance.now();
    if (aloud) speakQuestion(aloud);
    // Only when a question appears, not once it is answered.
  }, [question]);

  // Show the result for a moment, then move on.
  useEffect(() => {
    if (!last || !round) return;
    const pause = missed ? MISS_MS : prizeWon(round) ? EARNED_PAUSE : RIGHT_PAUSE;
    const t = setTimeout(() => setRound((r) => r && next(r)), pause);
    return () => clearTimeout(t);
  }, [last, missed]);

  // Time can run out without an answer, so not in onPick.
  const over = round !== null && isOver(round);
  useEffect(() => {
    if (!over) return;
    const level = levelOf(round.answers.map((a) => a.question.word));
    recordSpeed("lookalikes", { ms: msTaken(round), right: rightCount(round), level });
    // Once a round, when it ends.
  }, [over]);

  // More intense also while a question is open.
  useGameMusic(round !== null && !hasEnded(round), () =>
    round ? paceOf(round, last ? 0 : performance.now() - shownAt.current) : 0,
  );

  if (!round) return <Navigate to="/review/games" replace />;
  const ending = (
    <GameEnd
      end={!hasEnded(round) ? null : livesLeft(round) === 0 ? "gameOver" : "completed"}
      lastRight={round.timeUp ? null : last && !missed}
    />
  );
  // Over, and past the result of the last answer.
  if (!question || (isOver(round) && !picked))
    return (
      <>
        {ending}
        <Recap
          round={round}
          deck={deck}
          newHigh={isNewHigh(rightCount(round), before)}
          onAgain={() => {
            wakeAudio();
            newStreak();
            setBefore(gameRecord(progress, "lookalikes").score);
            setRound(startRound(deck));
          }}
          onDone={() => navigate("/review/games")}
        />
      </>
    );

  return (
    <>
      {ending}
      {earnedLabel}
      <div className="session-viewport streak-room pb-thumb space-y-3 overflow-y-auto pt-3 sm:space-y-5">
        <div className="flex items-center justify-between gap-3">
          <ExitPanda><BackLink to="/review/games" label="Games" /></ExitPanda>
          <span className="text-sm tabular-nums text-text-muted">
            {question.retry ? "Again · " : ""}
            {rightCount(round)} right
          </span>
          <Clock
            // A miss already counts the time its result is shown.
            left={msLeft(round) + (missed ? MISS_MS : 0)}
            running={!last || missed}
            earned={msEarned(round)}
            onEnd={() => setRound((r) => r && (r.timeUp ? r : { ...r, timeUp: true }))}
          />
          <LivesLeft left={livesLeft(round)} />
        </div>
        <QuestionCard
          key={round.index}
          question={question}
          picked={picked}
          prize={last ? prizeWon(round) : prizeOf(round)}
          row={inARow(round.answers.map(isRight))}
          meaning={deck.meaning}
          onPick={(choice, button) => {
            recordActivity("drill");
            const { word, answer: a } = question;
            if (alike(a, choice, words)) noteMixUps([{ w: word.simplified, a, b: choice }]);
            const answered = answer(round, choice, performance.now() - shownAt.current, deck);
            const earned = earnedSince(round, answered);
            speakAnswer(question.word.simplified, choice === question.answer, !deck.meaning, hasEnded(answered), earned);
            if (earned) showEarned(earned, button);
            setRound(answered);
            recordAnswer(
              "lookalikes",
              answered.answers.map((a) => a.question.word),
              rightCount(answered),
              msTaken(answered),
            );
          }}
        />
      </div>
    </>
  );
}
