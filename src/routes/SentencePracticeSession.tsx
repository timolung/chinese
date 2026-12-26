// Sentence practice session: thin orchestrator over sentence-practice/*.

import { useEffect, useState } from "react";
import { flushProgressNow } from "../data/useProgress.ts";
import { Navigate, useNavigate } from "react-router-dom";
import { newStreak } from "../feedback/answerSound.ts";
import { useSentenceSize } from "../review/sizeSetting.ts";
import { WordPopup, type WordPopupToken } from "../word-card/WordPopup.tsx";
import { requeueItems } from "../sentence-practice/buildItems.ts";
import { buildDeck } from "../sentence-practice/deck.ts";
import { ExerciseShell } from "../sentence-practice/ExerciseShell.tsx";
import { EXERCISE, showsOwnAnswer } from "../sentence-practice/exercises.ts";
import { Recap } from "../sentence-practice/Recap.tsx";
import {
  isAnswered,
  isDone,
  usePracticeSession,
} from "../sentence-practice/store.ts";
import { useBuildCtx } from "../sentence-practice/useBuildCtx.ts";
import { recordActivity } from "../data/activity.ts";
import type { Grade } from "../sentence-practice/types.ts";
import { useLeaveGuard } from "../ui/leaveGuard.ts";
import { unknownCount } from "../sentences/rank.ts";

export function SentencePracticeSession() {
  const navigate = useNavigate();
  const session = usePracticeSession();
  const ctx = useBuildCtx();
  const { size } = useSentenceSize();
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const done = isDone(session);
  useLeaveGuard(
    session.results.length > 0 && !done ? "This round will end, and its results aren't kept." : null,
    { closing: true },
  );
  useEffect(newStreak, [session.startedAt]);
  // Push any miss-driven flashcard updates as soon as the round ends.
  useEffect(() => {
    if (done) void flushProgressNow();
  }, [done]);

  if (session.items.length === 0)
    return <Navigate to="/review/sentences" replace />;
  if (!ctx) return <p className="text-sm text-text-dim">Loading sentences…</p>;

  const backToSetup = () => {
    void flushProgressNow();
    session.reset();
    navigate("/review/sentences");
  };

  if (done) {
    return (
      <>
        <Recap
          results={session.results}
          startedAt={session.startedAt}
          finishedAt={session.finishedAt}
          corpus={ctx.corpus}
          onWordTap={(word, wordId) =>
            setPopup({ text: word, vocab_id: wordId })
          }
          onTokenTap={(word) =>
            setPopup({
              text: word,
              vocab_id: ctx.vocabByHeadword.get(word)?.id ?? null,
            })
          }
          unknownIn={(id, target) =>
            unknownCount(
              ctx.corpus.byId.get(id)!,
              target,
              ctx.progress,
              ctx.vocabByHeadword,
            )
          }
          onNewRound={() => {
            const items = buildDeck(ctx, session.deck!, size);
            if (items.length) session.start(session.deck!, items);
            else backToSetup();
          }}
          onDone={backToSetup}
        />
        {popup ? (
          <>
            <div
              onClick={() => setPopup(null)}
              className="dim fixed inset-0 z-40 bg-black/40"
            />
            <WordPopup token={popup} onClose={() => setPopup(null)} />
          </>
        ) : null}
      </>
    );
  }

  const item = session.items[session.index];
  const sentence = ctx.corpus.byId.get(item.sentenceId);
  if (!sentence) {
    // Corpus changed under a running session; skip the item.
    session.next();
    return null;
  }
  const result = isAnswered(session) ? session.results[session.index] : null;
  const Exercise = EXERCISE[item.type];

  const onWordTap = (word: string) =>
    setPopup({
      text: word,
      vocab_id: ctx.vocabByHeadword.get(word)?.id ?? null,
    });

  function onAnswer(grade: Grade, picked?: string) {
    recordActivity("sentence");
    session.answer(
      grade,
      picked,
      grade === "wrong"
        ? requeueItems(ctx!, item, {
            allowTypeSwitch: session.deck?.type === "mix",
            last: session.index === session.items.length - 1,
          })
        : [],
    );
  }

  return (
    <ExerciseShell
      position={session.index + 1}
      total={session.items.length}
      type={item.type}
      retry={item.attempt === 2}
      sentence={sentence}
      srcRef={ctx.corpus.srcRef}
      result={result}
      onNext={session.next}
      onExit={() => {
        void flushProgressNow();
        navigate("/review/sentences");
      }}
      onWordTap={onWordTap}
      showReveal={!showsOwnAnswer(item.type)}
    >
      <Exercise
        key={session.index}
        item={item}
        sentence={sentence}
        result={result}
        onAnswer={onAnswer}
        onWordTap={onWordTap}
        srcRef={ctx.corpus.srcRef}
        onNext={session.next}
      />
      {popup ? (
        <>
          <div
            onClick={() => setPopup(null)}
            className="dim fixed inset-0 z-40 bg-black/40"
          />
          <WordPopup token={popup} onClose={() => setPopup(null)} />
        </>
      ) : null}
    </ExerciseShell>
  );
}
