// A round of replies: read a question, build its reply from tiles.

import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { recordActivity } from "../data/activity.ts";
import { flushProgressNow } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { newStreak } from "../feedback/answerSound.ts";
import { Question } from "../replies/Question.tsx";
import { makeRound, makeTurn, type Reply, type Turn } from "../replies/replies.ts";
import { ReplyRecap } from "../replies/ReplyRecap.tsx";
import { loadSeen, markSeen } from "../replies/seen.ts";
import { useKnown } from "../replies/useKnown.ts";
import { useReplies } from "../replies/useReplies.ts";
import { ExerciseShell } from "../sentence-practice/ExerciseShell.tsx";
import type { Grade, Result } from "../sentence-practice/types.ts";
import { WordOrder } from "../sentence-practice/WordOrder.tsx";
import { useSentenceCorpus } from "../sentences/useSentenceCorpus.ts";
import { LEAVE, useLeaveGuard } from "../ui/leaveGuard.ts";
import { WordPopup, type WordPopupToken } from "../word-card/WordPopup.tsx";

export function ReplySession() {
  const replies = useReplies();
  const corpus = useSentenceCorpus();
  if (!replies || !corpus) return <p className="text-sm text-text-dim">Loading sentences…</p>;
  return <Round replies={replies} srcRef={corpus.srcRef} />;
}

function Round({ replies, srcRef }: { replies: Reply[]; srcRef: string }) {
  const navigate = useNavigate();
  const vocab = useVocab();
  const known = useKnown();
  const newRound = () => makeRound(replies, known, loadSeen(), Math.random);
  const [turns, setTurns] = useState<Turn[]>(newRound);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [missed, setMissed] = useState<Set<string>>(new Set());
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const done = index >= turns.length;
  useLeaveGuard(
    (index > 0 || result) && !done ? "This round will end, and its results aren't kept." : null,
    { closing: true },
  );
  useEffect(newStreak, []);
  useEffect(() => {
    if (done) void flushProgressNow();
  }, [done]);

  if (turns.length === 0) return <Navigate to="/review/sentences" replace />;

  const leave = () => {
    void flushProgressNow();
    navigate("/review/sentences", { state: LEAVE });
  };
  if (done)
    return (
      <ReplyRecap
        turns={turns.filter((t) => t.item.attempt === 1)}
        missed={missed}
        onDone={leave}
        onAgain={() => {
          newStreak();
          setTurns(newRound());
          setMissed(new Set());
          setIndex(0);
        }}
      />
    );

  const { reply, item } = turns[index];
  const onWordTap = (word: string) =>
    setPopup({ text: word, vocab_id: vocab.find((v) => v.simplified === word)?.id ?? null });

  function onAnswer(grade: Grade) {
    recordActivity("sentence");
    markSeen(reply.a.id);
    setResult({ item, grade });
    if (grade !== "wrong" || item.attempt === 2) return;
    setMissed(new Set(missed).add(reply.a.id));
    setTurns([...turns, makeTurn(reply, known, Math.random, 2)]);
  }
  const onNext = () => {
    setResult(null);
    setIndex(index + 1);
  };

  return (
    <ExerciseShell
      position={index + 1}
      total={turns.length}
      type="reply"
      retry={item.attempt === 2}
      sentence={reply.a}
      srcRef={srcRef}
      result={result}
      onNext={onNext}
      onExit={leave}
      onWordTap={onWordTap}
    >
      <WordOrder
        key={index}
        item={item}
        sentence={reply.a}
        result={result}
        onAnswer={onAnswer}
        onWordTap={onWordTap}
        srcRef={srcRef}
        onNext={onNext}
        prompt={(checked) => <Question sentence={reply.q} done={checked} onWordTap={onWordTap} />}
      />
      {popup ? <WordPopup token={popup} onClose={() => setPopup(null)} /> : null}
    </ExerciseShell>
  );
}
