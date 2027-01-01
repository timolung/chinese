// Runs the current lesson: three parts of exercises, a review with a game, then
// its flashcards and story, then the recap. Its town shows at the stops between parts and at the end.
// Connects src/lesson (what comes next) to sentence practice (the
// exercises). Each result is saved as soon as it is graded, so closing the
// app never loses one; the graded exercise stays up until Next.

import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { recordActivity } from "../data/activity.ts";
import {
  flushProgressNow,
  getProgress,
  updateProgress,
} from "../data/useProgress.ts";
import { newStreak } from "../feedback/answerSound.ts";
import {
  atStory,
  grade,
  nextWord,
  skipStage,
  skipTranslate,
  STAGES,
  type Outcome,
  type Run,
} from "../lesson/engine.ts";
import { bringBack } from "../lesson/bringBack.ts";
import { addCheck } from "../lesson/checks.ts";
import { finishLesson } from "../lesson/finishLesson.ts";
import { FlashStep } from "../lesson/FlashStep.tsx";
import { LessonHeader } from "../lesson/LessonHeader.tsx";
import { LessonRecap } from "../lesson/LessonRecap.tsx";
import { addCard, addReview, cardDue, reviewDue } from "../lesson/mixedReview.ts";
import { gradeOpening, isRecall, openingWord } from "../lesson/opening.ts";
import { PartDone } from "../lesson/PartDone.tsx";
import { toNextPart } from "../lesson/partFour.ts";
import { isReplay } from "../lesson/replay.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import {
  OUTCOME,
  scheduleRating,
} from "../lesson/schedule.ts";
import { isHard } from "../past-words/order.ts";
import { useSaveReads } from "../past-words/reading.ts";
import { saveAnswers, withAnswer, type WordAnswer } from "../past-words/store.ts";
import { applyRating, createInitial, type Rating } from "../review/sm2.ts";
import { waitsFor } from "../review/waits.ts";
import { useBuildCtx } from "../sentence-practice/useBuildCtx.ts";
import type { Vocab } from "../data/types.ts";
import type { Item } from "../sentence-practice/types.ts";
import { usePicked } from "../ui/usePicked.ts";
import { LEAVE, useLeaveGuard } from "../ui/leaveGuard.ts";
import { stopSentence } from "../sentences/playSentence.ts";
import type { Place } from "../settings/places.ts";
import { useRoundData } from "../select-all/useRoundData.ts";
import { useGrammarQuestions } from "../grammar-question/useGrammarQuestions.ts";
import { lessonCheck, type LessonCheck } from "./lessonCheck.ts";
import { lessonExtra, type LessonExtra } from "./lessonExtra.ts";
import { LessonExtraStep } from "./LessonExtraStep.tsx";
import { LessonCheckStep } from "./LessonCheckStep.tsx";
import { lessonStageItem } from "./lessonReply.ts";
import { lessonCard, lessonReviewItem, lookalikeIn } from "./lessonReviewItem.ts";
import { duePairs } from "../mix-ups/store.ts";
import { saveMeaning } from "../data/extrasStore.ts";
import { meaningHad } from "../lesson/extras.ts";
import { missed } from "../lesson/redo.ts";
import { afterSentenceAnswer, availableIn, type Asked } from "./lessonAnswer.ts";
import { useLessonRedo } from "./useLessonRedo.tsx";
import { withMixUps } from "./lessonMixUps.ts";
import { useQuestions } from "../replies/questionStore.ts";
import { LessonMixedCard } from "./LessonMixedCard.tsx";
import { isFirstAsk, withWaiting } from "./lessonPast.ts";
import { LessonPartFour } from "./LessonPartFour.tsx";
import { LessonSentenceStep } from "./LessonSentenceStep.tsx";
import { LessonStoryStep } from "./LessonStoryStep.tsx";
import { OneLessonTown } from "./LessonTownView.tsx";

const TOWN = "mx-auto max-w-md overflow-hidden rounded-lg";

export function LessonSession() {
  const navigate = useNavigate();
  const { activeId, runs, finished, save } = useLessonRuns();
  const built = useBuildCtx();
  const ctx = useMemo(() => built && withWaiting(built), [built]);
  // The run as it was before the answer on screen, which is already saved.
  const [answered, setAnswered] = useState<Run | null>(null);
  // Picked once per turn, so a sync doesn't swap the exercise on screen.
  const pickReview = usePicked<Item>();
  const pickCard = usePicked<Vocab>();
  const [quietPart, setQuietPart] = useState(""); // no listening until the next part
  const roundData = useRoundData();
  const questions = useQuestions();
  const pickCheck = usePicked<LessonCheck>();
  const grammar = useGrammarQuestions();
  const pickExtra = usePicked<LessonExtra>();
  const redoOf = useLessonRedo();

  useEffect(newStreak, [activeId]);
  useSaveReads(`${activeId}:${activeId && runs[activeId]?.run.part}`);

  const going = !finished && activeId ? runs[activeId]?.run : undefined;
  useLeaveGuard(
    going && going.turn > 0 && (openingWord(going) || nextWord(going) || going.redo?.length || (going.partFour && !atStory(going)))
      ? isReplay(activeId!)
        ? "You can carry on with this part from Lessons until you close the app."
        : "Your lesson is saved. You can carry on with it later from Lessons."
      : null,
  );

  if (!finished && !(activeId && runs[activeId]))
    return <Navigate to="/review/lessons" replace />;
  if (!ctx) return <p className="text-sm text-text-dim">Loading lesson…</p>;

  if (finished)
    return (
      <LessonRecap
        run={finished.run}
        town={<div className={TOWN}><OneLessonTown id={finished.id} isNew /></div>}
        vocabById={ctx.vocabById}
        onLessons={() => navigate("/review/lessons")}
      />
    );

  const lessonId = activeId!;
  const run = answered ?? runs[lessonId].run;
  const replay = isReplay(lessonId); // one part done again: ends where the next would begin
  const endReplay = () => {
    finishLesson(lessonId, run);
    navigate("/review/lessons", { state: LEAVE });
  };
  const opening = openingWord(run);
  const recall = isRecall(run);
  const word = opening ?? nextWord(run);
  const available = availableIn(ctx);

  function commit(outcome: Outcome, from: { rating: Rating } | Asked, answers: WordAnswer[] = []) {
    // Ignore a second tap on an exercise that is already saved.
    if (!ctx || !word || useLessonRuns.getState().runs[lessonId]?.run !== run) return;
    const rating = "rating" in from ? from.rating : undefined;
    const asked = "rating" in from ? undefined : from;
    // Not word.id: an older lesson can hold the id of a repeated word.
    const id = ctx.vocabById.get(word.id)?.id ?? word.id;
    const write = recall ? null : scheduleRating(word, getProgress(id), outcome, rating);
    const again = !isFirstAsk(run, word);
    if (rating)
      updateProgress(id, (prev) =>
        withAnswer(prev, write ? applyRating(prev, id, write) : (prev ?? createInitial(id)), outcome !== "miss", { again }),
      );
    else saveAnswers(again ? answers.slice(1) : answers);
    recordActivity(rating ? "card" : "sentence");
    const next = asked
      ? afterSentenceAnswer(ctx, run, word, outcome, asked)
      : opening && rating
        ? gradeOpening(run, rating)
        : grade(run, { outcome, lapsed: write === "again" }, available);
    save(lessonId, { run: next });
    if (!recall) bringBack(next, word.id, id, outcome);
    if (!openingWord(next) && !nextWord(next)) void flushProgressNow();
  }

  const header = (place?: Place) => (
    <LessonHeader
      lessonId={lessonId}
      run={run}
      live={runs[lessonId].run}
      place={place}
      onExit={() => {
        stopSentence();
        void flushProgressNow();
        navigate("/review/lessons", { state: LEAVE });
      }}
    />
  );

  // Before the stop between two parts and before the story, too.
  if (roundData) {
    const key = `${lessonId}:${run.turn}:check${run.checks?.length}`;
    const item = pickCheck(key, () =>
      lessonCheck(run, ctx.vocab, ctx.vocabById, ctx.progress, roundData, ctx.rng, ctx),
    );
    if (item)
      return (
        <LessonCheckStep
          key={key}
          item={item}
          header={header()}
          onAnswer={(right) => {
            if (useLessonRuns.getState().runs[lessonId]?.run !== run) return;
            setAnswered(run);
            const { id, kind: check } = item.check;
            const about = !item.round && item.meaning;
            const again = about ? { meaning: about.right, sentence: about.sentence.id } : {};
            const next = addCheck(run, item.check, right);
            save(lessonId, { run: right ? next : missed(next, { kind: "check", id, check, ...again }) });
          }}
          onNext={() => setAnswered(null)}
        />
      );
  }

  const partKey = `${lessonId}:${run.part}`;
  const canListen = quietPart !== partKey;
  const redoStep = redoOf(ctx, lessonId, run, header, setAnswered, canListen, () => setQuietPart(partKey));

  if (run.partFour && !atStory(run))
    return (
      <LessonPartFour
        redo={redoStep}
        alone={replay}
        run={run}
        ctx={ctx}
        header={header}
        onRun={(next) => save(lessonId, { run: next })}
        onDone={() => {
          if (replay) return endReplay();
          save(lessonId, { run: toNextPart(run, ctx.vocab, ctx.progress) });
          void flushProgressNow();
        }}
      />
    );

  if (redoStep) return redoStep;

  if (!word && !atStory(run) && replay)
    return (
      <PartDone
        run={run}
        vocabById={ctx.vocabById}
        onStop={endReplay}
      />
    );

  if (!word && !atStory(run)) {
    const next = withMixUps(toNextPart(run, ctx.vocab, ctx.progress), duePairs(ctx.progress));
    const nextPart = () => {
      const back = meaningHad(run);
      const its = back && ctx.vocabById.get(back.id);
      if (its) saveMeaning(`${its.simplified}|${back.meaning}`);
      save(lessonId, { run: next });
    };
    return (
      <PartDone
        run={run}
        next={next.part! + 1}
        town={
          <div className={TOWN}>
            <OneLessonTown id={lessonId} now isNew board={false}
              stop={{ label: "Continue", name: `Continue with part ${next.part! + 1}`, onStart: nextPart }} />
          </div>
        }
        vocabById={ctx.vocabById}
        onNext={nextPart}
        onStop={() => {
          nextPart(); // so carrying on later goes straight to it
          void flushProgressNow();
          navigate("/review/lessons", { state: LEAVE });
        }}
      />
    );
  }

  if (!word)
    return (
      <>
        {header()}
        <LessonStoryStep
          words={run.words.flatMap((w) => ctx.vocabById.get(w.id) ?? [])}
          openedId={runs[lessonId].storyId}
          onRead={(storyId) => {
            save(lessonId, { storyId });
            navigate(`/stories/${storyId}`);
          }}
          onNone={() => finishLesson(lessonId, run)}
        />
      </>
    );

  const peers = run.words.flatMap((w) => ctx.vocabById.get(w.id) ?? []);
  if (!opening && roundData && grammar) {
    const key = `${lessonId}:${run.turn}:extra${run.cards?.length}:${run.reviews?.length}`;
    const item = pickExtra(key, () => lessonExtra(ctx, run, roundData, grammar));
    if (item) {
      const go = (next: Run) => {
        if (useLessonRuns.getState().runs[lessonId]?.run === run) save(lessonId, { run: next });
      };
      return (
        <LessonExtraStep
          key={key}
          item={item}
          run={run}
          srcRef={ctx.corpus.srcRef}
          header={header()}
          onAnswer={(next) => {
            setAnswered(run);
            go(next);
          }}
          onNext={(next) => (next ? go(next) : setAnswered(null))}
        />
      );
    }
  }
  if (!opening && cardDue(run)) {
    const key = `${lessonId}:${run.turn}:card`;
    const card = pickCard(key, () => lessonCard(ctx, run, peers));
    if (card) {
      const { id } = card;
      return (
        <LessonMixedCard
          key={key}
          card={card}
          like={lookalikeIn(peers, card)?.simplified}
          header={header("flashcards")}
          onRated={(rating) => {
            const next = addCard(run, id, OUTCOME[rating], isHard(ctx.progress[id]));
            save(lessonId, { run: rating === "again" ? missed(next, { kind: "card", id }) : next });
          }}
          saved={() => useLessonRuns.getState().runs[lessonId]?.run !== run}
        />
      );
    }
  }
  if (!opening && reviewDue(run)) {
    const key = `${lessonId}:${run.turn}:review`;
    const item = pickReview(key, () => lessonReviewItem(ctx, run, peers));
    // Nothing known yet to review: carry on with the lesson.
    if (item) {
      const done = (outcome?: Outcome) => {
        if (useLessonRuns.getState().runs[lessonId]?.run !== run) return;
        const next = addReview(run, item.wordId, outcome, isHard(ctx.progress[item.wordId]));
        const { wordId: id, sentenceId: sentence, type } = item;
        save(lessonId, { run: outcome && outcome !== "correct" ? missed(next, { kind: "sentence", id, sentence, type }) : next });
      };
      return (
        <LessonSentenceStep
          key={key}
          ctx={ctx}
          build={() => item}
          turn={run.turn}
          header={header("sentences")}
          onAnswer={(outcome, _, answers) => {
            setAnswered(run);
            recordActivity("sentence");
            saveAnswers(answers);
            done(outcome);
          }}
          onNext={() => setAnswered(null)}
          onSkip={() => done()}
          onUnavailable={() => done()}
        />
      );
    }
  }

  const stage = opening ? "flash" : STAGES[word.stage];
  const key = `${lessonId}:${run.turn}:${word.id}:${stage}`;
  const card = ctx.vocabById.get(word.id);
  if (stage === "flash" && card)
    return (
      <div className="session-viewport flex flex-col pt-3">
        {header("flashcards")}
        <FlashStep
          key={key}
          card={card}
          english={recall}
          waits={waitsFor(getProgress(card.id), card.id, (r) =>
            recall ? null : scheduleRating(word, getProgress(card.id), OUTCOME[r], r),
          )}
          onRate={(rating) => commit(OUTCOME[rating], { rating })}
        />
      </div>
    );
  return (
    <LessonSentenceStep
      key={key}
      ctx={ctx}
      build={() =>
        stage === "flash" ? null : lessonStageItem(ctx, run, word, stage, questions, peers, canListen)
      }
      turn={run.turn}
      header={header("sentences")}
      onAnswer={(outcome, from, answers) => {
        setAnswered(run);
        commit(outcome, from, answers);
      }}
      onNext={() => setAnswered(null)}
      onSkip={() => {
        const next = skipTranslate(run);
        save(lessonId, { run: next });
        if (!openingWord(next) && !nextWord(next)) void flushProgressNow();
      }}
      onCantListen={() => setQuietPart(partKey)}
      onUnavailable={() => save(lessonId, { run: opening ? gradeOpening(run, null) : skipStage(run, available) })}
    />
  );
}
