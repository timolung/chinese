// The step that asks something missed again, or null when it isn't time for that.

import type { ReactNode } from "react";
import { useGrammarQuestions } from "../grammar-question/useGrammarQuestions.ts";
import { bringBack } from "../lesson/bringBack.ts";
import type { Run } from "../lesson/engine.ts";
import { redone, redoNow } from "../lesson/redo.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import { allPairs } from "../mix-ups/store.ts";
import { useQuestions } from "../replies/questionStore.ts";
import { useRoundData } from "../select-all/useRoundData.ts";
import type { FullCtx } from "../sentence-practice/useBuildCtx.ts";
import type { Place } from "../settings/places.ts";
import { usePicked } from "../ui/usePicked.ts";
import { lessonRedo, type LessonRedo } from "./lessonRedo.ts";
import { LessonRedoStep } from "./LessonRedoStep.tsx";

export function useLessonRedo() {
  const { save } = useLessonRuns();
  const data = useRoundData();
  const grammar = useGrammarQuestions();
  const questions = useQuestions();
  const pick = usePicked<LessonRedo>();

  return (
    ctx: FullCtx,
    lessonId: string,
    run: Run,
    header: (place?: Place) => ReactNode,
    setAnswered: (run: Run | null) => void,
    canListen: boolean,
    onCantListen: () => void,
  ): ReactNode => {
    if (!redoNow(run).length) return null;
    if (!data || !grammar)
      return (
        <>
          {header()}
          <p className="text-sm text-text-dim">Loading…</p>
        </>
      );
    const key = `${lessonId}:${run.turn}:${run.redone}:${run.redo?.length}`;
    const item = pick(key, () => lessonRedo(ctx, run, { data, grammar, pairs: allPairs(ctx.progress), questions, canListen }));
    return item ? (
      <LessonRedoStep
        key={key}
        item={item}
        ctx={ctx}
        turn={run.turn}
        header={header}
        onAnswer={(right) => {
          if (useLessonRuns.getState().runs[lessonId]?.run !== run) return;
          setAnswered(run);
          const next = redone(run, item.redo, right ? "right" : "wrong");
          save(lessonId, { run: next });
          if (!right && item.redo.kind === "sentence") {
            const { id } = item.redo;
            bringBack(next, id, ctx.vocabById.get(id)?.id ?? id, "miss");
          }
        }}
        onSkip={() => save(lessonId, { run: redone(run, item.redo, "skipped") })}
        onCantListen={onCantListen}
        onNext={() => setAnswered(null)}
      />
    ) : null;
  };
}
