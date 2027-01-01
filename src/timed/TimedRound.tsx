// A round of Timed being played, until it ends: pick each falling word's meaning
// before it lands. Results never touch flashcard scheduling.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { recordActivity } from "../data/activity.ts";
import type { Vocab } from "../data/types.ts";
import { useProgress } from "../data/useProgress.ts";
import { newStreak } from "../feedback/answerSound.ts";
import { wakeAudio } from "../feedback/audio.ts";
import { useEarnedLabel } from "../games/EarnedLabel.tsx";
import { GameEnd } from "../games/GameEnd.tsx";
import { LivesLeft } from "../games/LivesLeft.tsx";
import { gameRecord, isNewHigh, levelOf, recordAnswer, recordSpeed, totalMs } from "../games/scores.ts";
import { PrizeLabel, rightAnswer, shineOf, shineOfRight, Sparks } from "../games/Shine.tsx";
import { speakAnswer } from "../games/sound.tsx";
import { inARow } from "../games/streak/inARow.ts";
import { Streak } from "../games/streak/Streak.tsx";
import { useGameMusic } from "../games/useGameMusic.ts";
import { ExitPanda } from "../panda/ExitPanda.tsx";
import { FallingWord, type FallHandle } from "./FallingWord.tsx";
import { answer, earnedSince, fallMs, goalOf, hasWon, isOver, isRight, livesLeft, meaningOf, nextDrop, paceOf, prizeOf, prizeWon, rightCount, type Game } from "./game.ts";

const RIGHT_PAUSE = 700; // long enough to read the pinyin
const WON_PAUSE = 1000; // long enough to see it shine
const WRONG_PAUSE = 1500; // long enough to read the right answer

export type Ended = { game: Game; newHigh: boolean; again: () => void };

export function TimedRound({
  start,
  leave,
  end,
  tooFew,
  onRight,
  records = true,
}: {
  start: () => Game | null; // null = too few words
  leave: ReactNode; // top left, while playing
  end: (ended: Ended) => ReactNode;
  tooFew: ReactNode;
  onRight?: (word: Vocab) => void; // after each right answer
  records?: boolean; // false in a lesson, where the words are picked for what the learner needs
}) {
  const { data: progress } = useProgress();
  const [game, setGame] = useState(start);
  const [before, setBefore] = useState(() => gameRecord(progress, "timed").score); // to beat
  const [index, setIndex] = useState(0); // which word is falling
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

  // By all the words, not the score to reach: a short round isn't a faster one.
  useGameMusic(game !== null && !isOver(game), () => (game ? paceOf(index, game.words.length) : 0));

  if (!game) return tooFew;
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
        {end({
          game,
          newHigh: records && isNewHigh(rightCount(game), before),
          again: () => {
            wakeAudio();
            setGame(start());
            setBefore(gameRecord(progress, "timed").score);
            setIndex(0);
            window.scrollTo(0, 0);
          },
        })}
      </>
    );

  const { word, right, choices } = game.drop;
  const prize = last ? prizeWon(game) : prizeOf(game);
  const row = inARow(game.answers.map(isRight));
  const shine = last ? (isRight(last) ? shineOfRight(prize, row) : "") : shineOf(prize);
  const inEnglish = game.answerIn === "english";
  const settle = (picked: string | null, button?: Element) => {
    if (last) return;
    recordActivity("drill");
    const answered = answer(game, picked, fall.current?.elapsed() ?? 0);
    const earned = earnedSince(game, answered);
    speakAnswer(word.simplified, picked === right, false, isOver(answered), earned);
    if (earned && button) showEarned(earned, button);
    setGame(answered);
    if (picked === right) onRight?.(word);
    if (!records) return;
    const score = rightCount(answered);
    const asked = answered.answers.map((a) => a.word);
    const ms = totalMs(answered.answers);
    recordAnswer("timed", asked, score, ms);
    if (isOver(answered)) recordSpeed("timed", { ms, right: score, level: levelOf(asked) });
  };

  return (
    <>
      {ending}
      <div className="session-viewport streak-room pb-thumb flex flex-col gap-3 overflow-y-auto pt-3">
        <div className="flex items-center justify-between gap-3 text-sm">
          <ExitPanda>{leave}</ExitPanda>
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
                ? `border-border ${shine}`
                : isRight(last)
                  ? `border-accent ${shine}`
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
              ms={fallMs(index, game.words.length)}
              shiny={shine !== ""}
              result={last && (isRight(last) ? "right" : "wrong")}
              onLand={() => settle(null)}
            />
          </div>
          <Streak row={row} />
          {prize && !last ? <PrizeLabel prize={prize} /> : null}
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2">
          {choices.map((c) => (
            <button
              key={`${index}-${c}`}
              type="button"
              disabled={last !== null}
              onClick={(e) => settle(c, e.currentTarget)}
              className={
                "flex h-16 touch-manipulation items-center justify-center rounded-lg border px-2 leading-tight " +
                (inEnglish ? "text-sm " : "zh text-2xl ") +
                (last === null
                  ? "border-border bg-surface active:border-accent-border"
                  : c === right
                    ? `${rightAnswer(row)} ${c === last.picked ? "animate-right" : ""}`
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
