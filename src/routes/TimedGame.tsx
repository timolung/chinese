// Timed game: pick each falling word's meaning before it lands. Results never
// touch flashcard scheduling.

import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { recordActivity } from "../data/activity.ts";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { newStreak } from "../feedback/answerSound.ts";
import { wakeAudio } from "../feedback/audio.ts";
import { getAnswerIn } from "../games/answerIn.tsx";
import { useEarnedLabel } from "../games/EarnedLabel.tsx";
import { GameEnd } from "../games/GameEnd.tsx";
import { LivesLeft } from "../games/LivesLeft.tsx";
import { gameRecord, isNewHigh, levelOf, recordAnswer, recordSpeed, totalMs } from "../games/scores.ts";
import { PrizeLabel, shineOf, Sparks } from "../games/Shine.tsx";
import { speakAnswer } from "../games/sound.tsx";
import { useGameFilter } from "../games/useGameFilter.ts";
import { useGameMusic } from "../games/useGameMusic.ts";
import { FallingWord, type FallHandle } from "../timed/FallingWord.tsx";
import { answer, earnedSince, fallMs, goalOf, hasWon, isOver, isRight, livesLeft, meaningOf, nextDrop, paceOf, prizeOf, prizeWon, rightCount, startGame } from "../timed/game.ts";
import { Review } from "../timed/Review.tsx";
import { BackLink } from "../ui/BackLink.tsx";

const RIGHT_PAUSE = 700; // long enough to read the pinyin
const WON_PAUSE = 1000; // long enough to see it shine
const WRONG_PAUSE = 1500; // long enough to read the right answer

export function TimedGame() {
  const navigate = useNavigate();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const { words } = useGameFilter();
  const [game, setGame] = useState(() => startGame(words, vocab, progress, getAnswerIn("english")));
  const [before, setBefore] = useState(() => gameRecord(progress, "timed").score); // to beat
  const [index, setIndex] = useState(0); // which word is falling
  const [paused, setPaused] = useState(false);
  const fall = useRef<FallHandle>(null);
  const { earnedLabel, showEarned } = useEarnedLabel();

  const last = game?.answers[index] ?? null; // answer to the current word
  const over = game !== null && index >= game.answers.length && isOver(game);

  useEffect(newStreak, [game?.startedAt]);

  // Show the result for a moment, then drop the next word (or finish).
  useEffect(() => {
    if (!last || !game) return;
    const t = setTimeout(
      () => {
        setGame((g) => g && (isOver(g) ? g : nextDrop(g)));
        setIndex((i) => i + 1);
      },
      prizeWon(game) ? WON_PAUSE : isRight(last) ? RIGHT_PAUSE : WRONG_PAUSE,
    );
    return () => clearTimeout(t);
  }, [last]);

  // Leaving the app or tab pauses.
  useEffect(() => {
    const onHide = () => document.hidden && setPaused(true);
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  useGameMusic(game !== null && !paused && !isOver(game), () => (game ? paceOf(index, goalOf(game)) : 0));

  if (!game) return <Navigate to="/review/games" replace />;
  const ending = (
    <GameEnd
      end={!isOver(game) ? null : hasWon(game) ? "completed" : "gameOver"}
      lastRight={hasWon(game)}
    />
  );
  if (over)
    return (
      <>
        {ending}
        <Review
          answers={game.answers}
          won={hasWon(game)}
          newHigh={isNewHigh(rightCount(game), before)}
          onAgain={() => {
            wakeAudio();
            setGame(startGame(words, vocab, progress, getAnswerIn("english")));
            setBefore(gameRecord(progress, "timed").score);
            setIndex(0);
            setPaused(false);
            window.scrollTo(0, 0);
          }}
          onBack={() => navigate("/review/games")}
        />
      </>
    );

  const { word, right, choices } = game.drop;
  const prize = last ? prizeWon(game) : prizeOf(game);
  const inEnglish = game.answerIn === "english";
  const settle = (picked: string | null, button?: Element) => {
    if (last || paused) return;
    recordActivity("drill");
    const answered = answer(game, picked, fall.current?.elapsed() ?? 0);
    const earned = earnedSince(game, answered);
    speakAnswer(word.simplified, picked === right, false, isOver(answered), earned);
    if (earned && button) showEarned(earned, button);
    setGame(answered);
    const score = rightCount(answered);
    const asked = answered.answers.map((a) => a.word);
    const ms = totalMs(answered.answers);
    recordAnswer("timed", asked, score, ms);
    if (isOver(answered)) recordSpeed("timed", { ms, right: score, level: levelOf(asked) });
  };

  return (
    <>
      {ending}
      <div className="session-viewport pb-thumb flex flex-col gap-3 overflow-y-auto pt-3">
        <div className="flex items-center justify-between gap-3 text-sm">
          <BackLink to="/review/games" label="Games" />
          <span className="tabular-nums text-text-muted">
            {rightCount(game)} / {goalOf(game)}
          </span>
          <LivesLeft left={livesLeft(game)} />
        </div>

        <div className="relative flex min-h-24 flex-1 flex-col sm:min-h-32">
          <div
            className={
              "relative flex-1 overflow-hidden rounded-lg border bg-surface " +
              (!last
                ? `border-border ${shineOf(prize)}`
                : isRight(last)
                  ? `border-accent ${shineOf(prize, true)}`
                  : "animate-wrong border-[var(--warn)]")
            }
          >
            {prize && last ? <Sparks /> : null}
            <FallingWord
              key={`${game.startedAt}-${index}`}
              ref={fall}
              text={inEnglish ? word.simplified : meaningOf(word)}
              chinese={inEnglish}
              pinyin={word.pinyin}
              ms={fallMs(index, goalOf(game))}
              paused={paused}
              shiny={prize !== null}
              result={last && (isRight(last) ? "right" : "wrong")}
              onLand={() => settle(null)}
            />
            {paused ? (
              <button
                type="button"
                onClick={() => {
                  wakeAudio();
                  setPaused(false);
                }}
                className="absolute inset-0 bg-bg/90 text-sm text-text"
              >
                Paused. Tap to continue
              </button>
            ) : null}
          </div>
          {prize && !last ? <PrizeLabel prize={prize} /> : null}
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2">
          {choices.map((c) => (
            <button
              key={`${index}-${c}`}
              type="button"
              disabled={last !== null || paused}
              onClick={(e) => settle(c, e.currentTarget)}
              className={
                "flex h-16 touch-manipulation items-center justify-center rounded-lg border px-2 leading-tight " +
                (inEnglish ? "text-sm " : "zh text-2xl ") +
                (last === null
                  ? "border-border bg-surface active:border-accent-border"
                  : c === right
                    ? `border-accent bg-accent-bg text-accent-fg ${c === last.picked ? "animate-right" : ""}`
                    : c === last.picked
                      ? "animate-wrong border-[var(--warn)] bg-[var(--warn)]/15 text-[var(--warn)]"
                      : "border-border bg-surface opacity-40")
              }
            >
              <span className="line-clamp-2">{c}</span>
            </button>
          ))}
        </div>
      </div>
      {earnedLabel}
    </>
  );
}
