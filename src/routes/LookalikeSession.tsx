// Look-alike drill: tell similar characters apart. The round lives only on
// this page, and results never touch flashcard scheduling.

import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useCharBreakdown } from "../breakdown-drilldown/useCharBreakdown.ts";
import { recordActivity } from "../data/activity.ts";
import { getAnswerIn } from "../games/answerIn.tsx";
import { speakAnswer } from "../games/sound.tsx";
import { useGameFilter } from "../games/useGameFilter.ts";
import { Compare } from "../lookalikes/Compare.tsx";
import { QuestionCard } from "../lookalikes/QuestionCard.tsx";
import { Recap } from "../lookalikes/Recap.tsx";
import { answer, next, startRound, summarize, type Deck } from "../lookalikes/round.ts";
import { useDeck } from "../lookalikes/useDeck.ts";
import { BackLink } from "../ui/BackLink.tsx";
import { BottomBar, PRIMARY_BUTTON } from "../ui/BottomBar.tsx";
import type { WordPopupToken } from "../word-card/WordPopup.tsx";
import { WordPopupOverlay } from "../word-card/WordPopupOverlay.tsx";

export function LookalikeSession() {
  const { words } = useGameFilter();
  const [answerIn] = useState(() => getAnswerIn("chinese"));
  const deck = useDeck(words, answerIn);
  return deck ? <Session deck={deck} /> : null; // null: a moment of loading
}

function Session({ deck }: { deck: Deck }) {
  const navigate = useNavigate();
  const { lookup } = useCharBreakdown();
  const [round, setRound] = useState(() => startRound(deck));
  const [popup, setPopup] = useState<WordPopupToken | null>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const picked = round?.answers[round.index]?.picked ?? null;

  // So Enter moves on after answering.
  useEffect(() => {
    if (picked) nextButton.current?.focus({ preventScroll: true });
  }, [picked]);

  if (!round) return <Navigate to="/review/games" replace />;
  const question = round.questions[round.index];
  if (!question)
    return (
      <Recap
        summary={summarize(round)}
        onAgain={() => setRound(startRound(deck))}
        onDone={() => navigate("/review/games")}
      />
    );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <BackLink to="/review/games" label="Games" />
        <span className="text-xs text-text-dim">
          {question.retry ? "Again · " : ""}
          {round.index + 1} / {round.questions.length}
        </span>
      </div>
      <QuestionCard
        key={round.index}
        question={question}
        picked={picked}
        meaning={deck.meaning}
        pinyin={lookup(question.answer, question.answer)?.pinyin ?? ""}
        onPick={(choice) => {
          recordActivity("drill");
          speakAnswer(deck.meaning ? question.answer : question.word.simplified, choice === question.answer);
          setRound(answer(round, choice, deck));
        }}
        onOpen={setPopup}
      />
      {picked ? (
        <>
          <Compare question={question} picked={picked} deck={deck} onOpen={setPopup} />
          <BottomBar>
            <button
              ref={nextButton}
              type="button"
              onClick={() => {
                setRound(next(round));
                window.scrollTo(0, 0);
              }}
              className={PRIMARY_BUTTON}
            >
              Next
            </button>
          </BottomBar>
        </>
      ) : null}
      <WordPopupOverlay token={popup} onClose={() => setPopup(null)} />
    </div>
  );
}
