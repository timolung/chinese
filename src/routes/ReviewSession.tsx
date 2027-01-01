// The flip-and-rate review loop.

import { useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { recordActivity } from "../data/activity.ts";
import {
  flushProgressNow,
  updateProgress,
  useProgress,
} from "../data/useProgress.ts";
import { ExitPanda } from "../panda/ExitPanda.tsx";
import { withAnswer } from "../past-words/store.ts";
import { isComplete, missedThisSession, useSession } from "../review/session.ts";
import { applyRating, isUnseen, type Rating } from "../review/sm2.ts";
import { waitsFor } from "../review/waits.ts";
import {
  applyPracticeRating,
  countRating,
  isPracticeMode,
  practiceRating,
} from "../review/practice.ts";
import { ReviewCard } from "../review/ReviewCard.tsx";
import { CardDetail } from "../review/CardDetail.tsx";
import { RatingBar } from "../review/RatingRow.tsx";
import { SessionRecap } from "../review/SessionRecap.tsx";
import { NEW_BATCH } from "../review/sizeSetting.ts";
import { createLesson } from "../lesson/lessons.ts";
import { useNextFive } from "../lesson/useNextFive.ts";
import { useReviewPrefs } from "../settings/useReviewPrefs.ts";
import { SettingsButton } from "../settings/SettingsButton.tsx";
import { useLeaveGuard } from "../ui/leaveGuard.ts";
import { autoSpeak } from "../speech/autoSpeak.ts";

// Where Home and Exit lead: Learn, or the page that started the session and said so.
const useHome = (): string => useLocation().state?.home ?? "/review";

export function ReviewSession() {
  const home = useHome();
  const navigate = useNavigate();
  const vocab = useVocab();
  const vocabById = useMemo(
    () => Object.fromEntries(vocab.map((v) => [v.id, v])),
    [vocab],
  );
  const { data: progressRows } = useProgress();

  const session = useSession();
  const { queue, index, flipped } = session;
  const { englishFront } = useReviewPrefs();

  useEffect(() => {
    if (queue.length === 0) navigate(home, { replace: true });
  }, [queue.length, navigate, home]);

  // In an effect, not while rendering: a failed save re-renders this page,
  // which would try again at once, forever.
  const done = isComplete(session);
  useLeaveGuard(
    session.reviewed > 0 && !done
      ? "This session will end. The cards you rated are saved."
      : null,
    { closing: true },
  );
  useEffect(() => {
    if (done) void flushProgressNow();
  }, [done]);

  if (done) return <SessionSummary />;

  const currentId = queue[index];
  const card = vocabById[currentId];
  if (!card) return null;

  const practice = isPracticeMode(session.mode);
  const missed = missedThisSession(session, currentId);
  const apply = missed ? countRating : practice ? applyPracticeRating : applyRating;
  function rate(rating: Rating) {
    updateProgress(currentId, (prev) => withAnswer(prev, apply(prev, currentId, rating), rating !== "again", { again: missed }));
    session.recordRating(rating);
    recordActivity("card");
    session.advance();
  }

  const progress = queue.length > 0 ? ((index + 1) / queue.length) * 100 : 0;
  const correctRate =
    session.reviewed > 0
      ? Math.round((session.correct / session.reviewed) * 100)
      : null;

  function exit() {
    void flushProgressNow();
    navigate(home);
  }

  return (
    <div className="session-viewport flex flex-col pt-3">
      <div className="mb-3 space-y-2">
        <div className="flex items-center justify-between gap-3 text-xs text-text-muted">
          <ExitPanda>
            <button
              onClick={exit}
              className="inline-flex min-h-11 items-center rounded-sm px-2 text-text-muted transition-colors hover:bg-surface-raised hover:text-accent"
              aria-label="Exit session"
            >
              ← Exit
            </button>
          </ExitPanda>
          <span>
            {index + 1} / {queue.length}
            {correctRate !== null ? ` · ${correctRate}% correct` : ""}
            {practice ? (
              <span className="ml-2 rounded-sm border border-accent-border bg-accent-bg px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-accent-soft">
                Practice
              </span>
            ) : null}
          </span>
          <SettingsButton place="review" />
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-border">
          <div
            className="h-full bg-accent transition-[width] duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div key={currentId} className={`flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain ${flipped ? "" : "pb-thumb"}`}>
        <ReviewCard
          card={card}
          flipped={flipped}
          english={englishFront && !isUnseen(progressRows[currentId])} // a new word is met in Chinese
          onFlip={() => {
            session.flip();
            autoSpeak("flashcards", card.simplified);
          }}
        />

        {flipped ? (
          <CardDetail card={card} />
        ) : (
          <p className="mt-4 text-center text-sm text-text-dim">
            Tap the card to reveal.
          </p>
        )}
      </div>

      {flipped ? (
        <RatingBar
          onRate={rate}
          waits={waitsFor(progressRows[currentId] ?? null, currentId, (r) =>
            missed ? null : practice ? practiceRating(progressRows[currentId] ?? null, r) : r,
          )}
        />
      ) : null}
    </div>
  );
}

function SessionSummary() {
  const home = useHome();
  const navigate = useNavigate();
  const { reviewed, correct, mode, startedAt, finishedAt, log } =
    useSession();
  const reset = useSession((s) => s.reset);
  const vocab = useVocab();
  const vocabById = useMemo(
    () => Object.fromEntries(vocab.map((v) => [v.id, v])),
    [vocab],
  );
  const seconds = Math.round(
    ((finishedAt ?? Date.now()) - startedAt) / 1000,
  );
  const accuracy = reviewed > 0 ? Math.round((correct / reviewed) * 100) : 0;
  const { path: nextFive } = useNextFive();
  const start = useSession((s) => s.start);

  // Straight into another batch of new cards; back to Review if none left.
  function learnMore() {
    const newMode = { kind: "new", limit: NEW_BATCH } as const;
    if (nextFive.length === 0) {
      reset();
      navigate(home);
      return;
    }
    createLesson(nextFive);
    start(nextFive, newMode);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Session done
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {reviewed} {reviewed === 1 ? "card" : "cards"} reviewed · {accuracy}% correct · {seconds}s
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => {
            reset();
            navigate(home);
          }}
          className="rounded-md border border-border bg-surface px-4 py-2 text-sm text-text transition-colors duration-200 hover:border-accent-border hover:text-accent"
        >
          {home === "/review" ? "Home" : "Back to lessons"}
        </button>
        <button
          onClick={learnMore}
          className="rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:translate-y-0"
        >
          New session
        </button>
      </div>
      <SessionRecap log={log} vocabById={vocabById} />
      <p className="text-xs text-text-dim">Mode: {mode?.kind ?? "—"}</p>
    </div>
  );
}
