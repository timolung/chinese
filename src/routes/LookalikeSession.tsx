// Look-alike drill: how many similar characters can you tell apart in a
// minute? The round lives only on this page, and results never touch
// flashcard scheduling.

import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { recordActivity } from "../data/activity.ts";
import { useProgress } from "../data/useProgress.ts";
import { newStreak } from "../feedback/answerSound.ts";
import { wakeAudio } from "../feedback/audio.ts";
import { getAnswerIn } from "../games/answerIn.tsx";
import { GameEnd } from "../games/GameEnd.tsx";
import { LivesLeft } from "../games/LivesLeft.tsx";
import { gameRecord, isNewHigh, levelOf, recordAnswer, recordSpeed } from "../games/scores.ts";
import { speakAnswer, speakQuestion } from "../games/sound.tsx";
import { useGameFilter } from "../games/useGameFilter.ts";
import { useGameMusic } from "../games/useGameMusic.ts";
import { Clock } from "../lookalikes/Clock.tsx";
import { QuestionCard } from "../lookalikes/QuestionCard.tsx";
import { Recap } from "../lookalikes/Recap.tsx";
import { answer, hasEnded, isOver, livesLeft, MISS_MS, msLeft, msTaken, next, rightCount, ROUND_MS, startRound, type Deck } from "../lookalikes/round.ts";
import { useDeck } from "../lookalikes/useDeck.ts";
import { BackLink } from "../ui/BackLink.tsx";

const RIGHT_PAUSE = 250; // to see that it was right; the clock stops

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
  const question = round?.questions[round.index];
  const last = round?.answers[round.index] ?? null; // the answer to it
  const picked = last?.picked ?? null;
  const missed = last !== null && last.picked !== last.question.answer;

  useEffect(newStreak, []);

  // Its pinyin is part of the question, unless the answers are in English.
  const aloud = question && !deck.meaning && !isOver(round) ? question.word.simplified : null;
  useEffect(() => {
    shownAt.current = performance.now();
    if (aloud) speakQuestion(aloud);
    // Only when a question appears, not once it is answered.
  }, [question]);

  // Show the result for a moment, then move on.
  useEffect(() => {
    if (!last) return;
    const t = setTimeout(() => setRound((r) => r && next(r)), missed ? MISS_MS : RIGHT_PAUSE);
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

  // More intense as the minute runs out, also while a question is open.
  useGameMusic(round !== null && !hasEnded(round), () => {
    if (!round) return 0;
    const open = last ? 0 : performance.now() - shownAt.current;
    return 1 - (msLeft(round) - open) / ROUND_MS;
  });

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
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <BackLink to="/review/games" label="Games" />
          <span className="text-sm tabular-nums text-text-muted">
            {question.retry ? "Again · " : ""}
            {rightCount(round)} right
          </span>
          <Clock
            // A miss already counts the time its result is shown.
            left={msLeft(round) + (missed ? MISS_MS : 0)}
            running={!last || missed}
            onEnd={() => setRound((r) => r && (r.timeUp ? r : { ...r, timeUp: true }))}
          />
          <LivesLeft left={livesLeft(round)} />
        </div>
        <QuestionCard
          key={round.index}
          question={question}
          picked={picked}
          meaning={deck.meaning}
          onPick={(choice) => {
            recordActivity("drill");
            const said = deck.meaning ? question.answer : question.word.simplified;
            const answered = answer(round, choice, performance.now() - shownAt.current, deck);
            speakAnswer(said, choice === question.answer, !deck.meaning, hasEnded(answered));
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
