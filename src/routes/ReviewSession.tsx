// The flip-and-rate review loop.

import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { useEnrichment } from "../data/useEnrichment.ts";
import {
  flushProgressNow,
  updateProgress,
  useProgress,
} from "../data/useProgress.ts";
import { isComplete, useSession } from "../review/session.ts";
import { applyRating, type Rating } from "../review/sm2.ts";
import { applyPracticeRating, isPracticeMode } from "../review/practice.ts";
import { BreakdownWithDrillDown } from "../breakdown-drilldown/BreakdownWithDrillDown.tsx";
import { ExamplePanel } from "../ui/ExamplePanel.tsx";
import { CardActions } from "../ui/CardActions.tsx";
import { WordHeader } from "../ui/WordHeader.tsx";
import { WordGlosses } from "../ui/WordGlosses.tsx";
import { vocabMeta } from "../ui/vocabMeta.ts";
import { ReviewCard } from "../review/ReviewCard.tsx";
import { SessionRecap } from "../review/SessionRecap.tsx";
import { SentencesButton } from "../word-card/SentencesButton.tsx";
import { WordStats } from "../ui/WordStats.tsx";
import { autoSpeak } from "../speech/autoSpeak.ts";

export function ReviewSession() {
  const navigate = useNavigate();
  const vocab = useVocab();
  const vocabById = useMemo(
    () => Object.fromEntries(vocab.map((v) => [v.id, v])),
    [vocab],
  );
  const { data: enrichment } = useEnrichment();
  useProgress(); // subscribe so re-renders catch mutations

  const session = useSession();
  const { queue, index, flipped } = session;

  useEffect(() => {
    if (queue.length === 0) navigate("/review", { replace: true });
  }, [queue.length, navigate]);

  if (isComplete(session)) {
    void flushProgressNow();
    return <SessionSummary />;
  }

  const currentId = queue[index];
  const card = vocabById[currentId];
  if (!card) return null;
  const enriched = enrichment[currentId];

  const practice = isPracticeMode(session.mode);
  function rate(rating: Rating) {
    updateProgress(currentId, (prev) =>
      practice
        ? applyPracticeRating(prev, currentId, rating)
        : applyRating(prev, currentId, rating),
    );
    session.recordRating(rating);
    session.advance();
  }

  const progress = queue.length > 0 ? ((index + 1) / queue.length) * 100 : 0;
  const correctRate =
    session.reviewed > 0
      ? Math.round((session.correct / session.reviewed) * 100)
      : null;

  function exit() {
    if (session.reviewed === 0 || confirm("End this session?")) {
      void flushProgressNow();
      session.reset();
      navigate("/review");
    }
  }

  return (
    <div className="flex min-h-[70vh] flex-col">
      <div className="mb-3 space-y-2">
        <div className="flex items-center justify-between gap-3 text-xs text-text-muted">
          <button
            onClick={exit}
            className="rounded-sm px-2 py-1 text-text-muted transition-colors hover:bg-surface-raised hover:text-accent"
            aria-label="Exit session"
          >
            ← Exit
          </button>
          <span>
            {index + 1} / {queue.length}
            {correctRate !== null ? ` · ${correctRate}% correct` : ""}
            {practice ? (
              <span className="ml-2 rounded-sm border border-accent-border bg-accent-bg px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-sage-200">
                Practice
              </span>
            ) : null}
          </span>
          <span>
            HSK {card.hsk_level} · {card.section ?? "—"}
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface">
          <div
            className="h-full bg-accent transition-[width] duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <ReviewCard
        card={card}
        flipped={flipped}
        onFlip={() => {
          session.flip();
          autoSpeak("flashcards", card.simplified);
        }}
      />

      {flipped ? (
        <div className="mt-4 space-y-4 pb-40">
          <WordHeader
            text={card.simplified}
            pinyin={card.pinyin}
            pos={card.pos}
            meta={vocabMeta(card)}
            size="lg"
            showGlyph={false}
          />
          <WordGlosses english={card.english} size="lg" />
          <CardActions id={currentId} />
          <BreakdownWithDrillDown
            word={card.simplified}
            breakdown={enriched?.breakdown ?? null}
          />
          <ExamplePanel wordId={currentId} />
          <SentencesButton
            key={currentId}
            id={currentId}
            word={card.simplified}
          />
          <WordStats id={currentId} />
        </div>
      ) : (
        <p className="mt-4 text-center text-sm text-text-dim">
          Tap the card to reveal.
        </p>
      )}

      {flipped ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur">
          <div
            className="mx-auto max-w-3xl px-4 pt-6 pb-6"
            style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
          >
            <RatingRow onRate={rate} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RatingRow({ onRate }: { onRate: (r: Rating) => void }) {
  const buttons: Array<{
    rating: Rating;
    label: string;
    hint: string;
    style: string;
  }> = [
    {
      rating: "again",
      label: "Again",
      hint: "<1d",
      style: "border-[var(--warn)]/50 bg-[var(--warn)]/15 text-[var(--warn)] hover:bg-[var(--warn)]/25",
    },
    {
      rating: "hard",
      label: "Hard",
      hint: "soon",
      style: "border-[var(--highlight)]/50 bg-[var(--highlight)]/15 text-[var(--highlight)] hover:bg-[var(--highlight)]/25",
    },
    {
      rating: "good",
      label: "Good",
      hint: "next",
      style: "border-[var(--accent)]/50 bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)]/25",
    },
    {
      rating: "easy",
      label: "Easy",
      hint: "later",
      style: "border-[var(--info)]/50 bg-[var(--info)]/15 text-[var(--info)] hover:bg-[var(--info)]/25",
    },
  ];
  return (
    <div className="grid grid-cols-4 gap-2">
      {buttons.map((b) => (
        <button
          key={b.rating}
          onClick={() => onRate(b.rating)}
          className={`rounded-lg border px-3 py-3 text-sm font-medium transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.99] ${b.style}`}
        >
          <div className="font-display">{b.label}</div>
          <div className="text-xs opacity-70">{b.hint}</div>
        </button>
      ))}
    </div>
  );
}

function SessionSummary() {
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
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Session done
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {reviewed} cards reviewed · {accuracy}% correct · {seconds}s
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => {
            reset();
            navigate("/review");
          }}
          className="rounded-md border border-accent-border bg-accent-bg px-4 py-2 text-sm font-medium text-accent-fg transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:translate-y-0 active:scale-[0.99]"
        >
          New session
        </button>
        <button
          onClick={() => {
            reset();
            navigate("/");
          }}
          className="rounded-md border border-border bg-surface px-4 py-2 text-sm text-text transition-colors duration-200 hover:border-accent-border hover:text-accent"
        >
          Home
        </button>
      </div>
      <SessionRecap log={log} vocabById={vocabById} />
      <p className="text-xs text-text-dim">Mode: {mode?.kind ?? "—"}</p>
    </div>
  );
}
