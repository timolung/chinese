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
        <div className="flex items-center justify-between gap-3 text-xs text-neutral-400">
          <button
            onClick={exit}
            className="rounded px-2 py-1 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
            aria-label="Exit session"
          >
            ← Exit
          </button>
          <span>
            {index + 1} / {queue.length}
            {correctRate !== null ? ` · ${correctRate}% correct` : ""}
            {practice ? (
              <span className="ml-2 rounded bg-sky-900/60 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-sky-200">
                Practice
              </span>
            ) : null}
          </span>
          <span>
            HSK {card.hsk_level} · {card.section ?? "—"}
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-neutral-900">
          <div
            className="h-full bg-emerald-500 transition-[width] duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div
        onClick={() => !flipped && session.flip()}
        className="flex flex-1 cursor-pointer select-none items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 p-8"
      >
        <div className="zh text-7xl leading-none">{card.simplified}</div>
      </div>

      {flipped ? (
        <div className="mt-4 space-y-4">
          <CardActions id={currentId} />
          <RatingRow onRate={rate} />
          <div>
            <div className="text-xl text-neutral-100">{card.pinyin}</div>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-neutral-300">
              {card.english.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
          <BreakdownWithDrillDown
            word={card.simplified}
            breakdown={enriched?.breakdown ?? null}
          />
          <ExamplePanel wordId={currentId} />
        </div>
      ) : (
        <p className="mt-4 text-center text-sm text-neutral-500">
          Tap the card to reveal.
        </p>
      )}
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
      style: "bg-red-900/60 text-red-100 hover:bg-red-900/80",
    },
    {
      rating: "hard",
      label: "Hard",
      hint: "soon",
      style: "bg-amber-900/60 text-amber-100 hover:bg-amber-900/80",
    },
    {
      rating: "good",
      label: "Good",
      hint: "next",
      style: "bg-emerald-900/60 text-emerald-100 hover:bg-emerald-900/80",
    },
    {
      rating: "easy",
      label: "Easy",
      hint: "later",
      style: "bg-sky-900/60 text-sky-100 hover:bg-sky-900/80",
    },
  ];
  return (
    <div className="grid grid-cols-4 gap-2">
      {buttons.map((b) => (
        <button
          key={b.rating}
          onClick={() => onRate(b.rating)}
          className={`rounded-lg px-3 py-3 text-sm font-medium ${b.style}`}
        >
          <div>{b.label}</div>
          <div className="text-xs opacity-70">{b.hint}</div>
        </button>
      ))}
    </div>
  );
}

function SessionSummary() {
  const navigate = useNavigate();
  const { reviewed, correct, mode, startedAt } = useSession();
  const reset = useSession((s) => s.reset);
  const seconds = Math.round((Date.now() - startedAt) / 1000);
  const accuracy = reviewed > 0 ? Math.round((correct / reviewed) * 100) : 0;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Session done</h1>
        <p className="mt-1 text-sm text-neutral-400">
          {reviewed} cards reviewed · {accuracy}% correct · {seconds}s
        </p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => {
            reset();
            navigate("/review");
          }}
          className="rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900"
        >
          New session
        </button>
        <button
          onClick={() => {
            reset();
            navigate("/");
          }}
          className="rounded border border-neutral-700 px-4 py-2 text-sm text-neutral-300"
        >
          Home
        </button>
      </div>
      <p className="text-xs text-neutral-500">
        Mode: {mode?.kind ?? "—"}
      </p>
    </div>
  );
}
