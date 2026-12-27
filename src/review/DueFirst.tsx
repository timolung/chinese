// A banner while flashcards are due: they come before a new lesson. The session it starts
// leads back to `home`.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { buildQueue, countDue } from "./queries.ts";
import { useSession } from "./session.ts";
import { endOfLocalDay } from "./time.ts";

export function DueFirst({ home }: { home: string }) {
  const navigate = useNavigate();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const start = useSession((s) => s.start);
  const { total } = useMemo(() => countDue(vocab, progress, endOfLocalDay()), [vocab, progress]);
  if (total === 0) return null;
  return (
    <button
      type="button"
      data-tap="drop"
      onClick={() => {
        const mode = { kind: "due" } as const;
        start(buildQueue(vocab, progress, mode, endOfLocalDay()), mode);
        navigate("/review/session", { state: { home } });
      }}
      className="mb-2 flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-[var(--highlight)]/50 bg-[var(--highlight)]/10 px-4 py-2 text-left text-sm text-text"
    >
      <span>
        <b className="font-medium">{total.toLocaleString()} {total === 1 ? "flashcard" : "flashcards"}</b> to review first
      </span>
      <span className="text-[var(--highlight)]">Review</span>
    </button>
  );
}
