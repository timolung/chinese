// The flashcards due today, and the way to review them: they come before a new lesson. The
// session leads back to `home`.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab } from "../data/useVocab.ts";
import { buildQueue, countDue } from "./queries.ts";
import { useSession } from "./session.ts";
import { endOfLocalDay } from "./time.ts";

export function useDueCards(home: string): { due: number; review: () => void } {
  const navigate = useNavigate();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const start = useSession((s) => s.start);
  const { total } = useMemo(() => countDue(vocab, progress, endOfLocalDay()), [vocab, progress]);
  return {
    due: total,
    review() {
      const mode = { kind: "due" } as const;
      start(buildQueue(vocab, progress, mode, endOfLocalDay()), mode);
      navigate("/review/session", { state: { home } });
    },
  };
}
