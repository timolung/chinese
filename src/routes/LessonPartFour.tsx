// Part 4 of a lesson: flashcards of other words and pairs mixed up before, then a round of Timed. Skipping
// the round, or losing it, changes nothing about the lesson.

import { useState, type ReactNode } from "react";
import { recordActivity } from "../data/activity.ts";
import { getProgress, updateProgress, useProgress } from "../data/useProgress.ts";
import { wakeAudio } from "../feedback/audio.ts";
import { getAnswerIn } from "../games/answerIn.tsx";
import { gameRecord } from "../games/scores.ts";
import type { Run } from "../lesson/engine.ts";
import { afterQuestion } from "../lesson/fire.ts";
import { FlashStep } from "../lesson/FlashStep.tsx";
import { missed } from "../lesson/redo.ts";
import { cardDone, otherWords, scoreToReach } from "../lesson/partFour.ts";
import { applyExtraRating, extraRating, OUTCOME } from "../lesson/schedule.ts";
import { MixUpStep } from "../mix-ups/MixUpStep.tsx";
import { pairId, type Pair } from "../mix-ups/pairs.ts";
import { answerMixUp, useMixUps } from "../mix-ups/store.ts";
import { inOrder } from "../past-words/order.ts";
import { noteRead } from "../past-words/reading.ts";
import { withAnswer } from "../past-words/store.ts";
import { waitsFor } from "../review/waits.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import type { Place } from "../settings/places.ts";
import { hasWon, MIN_WORDS, startRound } from "../timed/game.ts";
import { Review } from "../timed/Review.tsx";
import { TimedRound } from "../timed/TimedRound.tsx";
import { mixUpAt } from "./lessonMixUps.ts";
import { BottomBar, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";

export function LessonPartFour({
  run,
  ctx,
  header,
  redo,
  alone = false,
  onRun,
  onDone,
}: {
  run: Run;
  ctx: BuildCtx;
  header: (place?: Place) => ReactNode;
  redo: ReactNode; // what was missed, after the cards; null when there is nothing
  alone?: boolean; // done again by itself, with no story after it
  onRun: (next: Run) => void;
  onDone: () => void;
}) {
  const { vocab, vocabById } = ctx;
  const { data: progress } = useProgress();
  const { due } = useMixUps();
  // A mix-up answered but still on screen: it is already saved and off the list.
  const [answered, setAnswered] = useState<Pair | null>(null);
  const [playing, setPlaying] = useState(false);
  // Stays the same while playing, as a sync can bring another best.
  const [goal] = useState(() => scoreToReach(gameRecord(progress, "timed").score));

  // A word no longer in the dictionary, or a pair asked elsewhere today, is passed over.
  const first = run.partFour!.left.find((id) => vocabById.has(id) || mixUpAt(id, due));
  const pair = answered ?? (first && mixUpAt(first, due));
  if (pair)
    return (
      <MixUpStep
        key={pairId(pair)}
        pair={pair}
        ctx={ctx}
        header={header()}
        onAnswer={(right) => {
          setAnswered(pair);
          answerMixUp(pair, right);
          recordActivity("drill");
          const next = cardDone(run, first!, right ? "correct" : "miss");
          onRun(right ? next : missed(next, { kind: "pair", pair: pairId(pair) }));
        }}
        onNext={() => setAnswered(null)}
      />
    );
  const card = first && vocabById.get(first);
  if (card) {
    const { id } = card;
    return (
      <div className="session-viewport flex flex-col pt-3">
        {header("flashcards")}
        <FlashStep
          key={id}
          card={card}
          note="Not in this lesson"
          waits={waitsFor(getProgress(id), id, (r) => extraRating(getProgress(id), r))}
          onRate={(rating) => {
            updateProgress(id, (prev) => withAnswer(prev, applyExtraRating(prev, id, rating), rating !== "again"));
            recordActivity("card");
            const next = cardDone(run, id, OUTCOME[rating]);
            onRun(rating === "again" ? missed(next, { kind: "card", id }) : next);
          }}
        />
      </div>
    );
  }

  if (redo) return redo;

  const mine = run.words.flatMap((w) => vocabById.get(w.id) ?? []);
  const others = otherWords(run, vocab, progress);
  const byWait = () => inOrder(others, progress, Math.random);
  const canPlay = mine.length + others.length >= MIN_WORDS;
  const button = (label: string, onClick: () => void, className: string) => (
    <button type="button" onClick={onClick} className={className}>
      {label}
    </button>
  );
  if (playing)
    return (
      <TimedRound
        start={() => startRound(mine, byWait(), goal, vocab, progress, getAnswerIn("english"))}
        leave={button("Skip", onDone, "min-h-11 rounded-sm px-2 text-text-muted hover:text-accent")}
        tooFew={null}
        records={false}
        // A miss costs a life there, and not the fire too. It may only have been too slow, and a right
        // one a guess, so the word counts as read.
        onRight={(word) => {
          noteRead([word.id]);
          onRun({ ...run, fire: afterQuestion(run.fire, true) });
        }}
        end={({ game, newHigh, again }) => (
          <Review
            answers={game.answers}
            won={hasWon(game)}
            newHigh={newHigh}
            title={hasWon(game) ? `${goal} right, part 4 done` : "Out of lives"}
            onAgain={again}
            onBack={onDone}
            buttons={
              hasWon(game) ? (
                button(alone ? "Back to lessons" : "Go on to the story", onDone, PRIMARY_BUTTON)
              ) : (
                <>
                  {button(alone ? "Back to lessons" : "Go on without it", onDone, SECONDARY_BUTTON)}
                  {button("Try again", again, PRIMARY_BUTTON)}
                </>
              )
            }
          />
        )}
      />
    );
  return (
    <>
      {header()}
      <div className="mt-6">
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          {canPlay ? `Timed: get ${goal} right` : "Part 4 complete"}
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {canPlay
            ? "Pick what each word means before it lands. This lesson's words come early, and you have three lives."
            : "Once you know a few more words, there is a game here."}
        </p>
      </div>
      <BottomBar>
        {canPlay ? (
          <>
            {button("Skip", onDone, SECONDARY_BUTTON)}
            {button("Start", () => {
              wakeAudio();
              setPlaying(true);
            }, PRIMARY_BUTTON)}
          </>
        ) : (
          button(alone ? "Back to lessons" : "Go on to the story", onDone, PRIMARY_BUTTON)
        )}
      </BottomBar>
    </>
  );
}
