// The step that asks something missed once more, or null when nothing is left to redo.

import type { ReactNode } from "react";
import { useGrammarQuestions } from "../grammar-question/useGrammarQuestions.ts";
import type { Run } from "../lesson/engine.ts";
import { redone } from "../lesson/redo.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import { allPairs } from "../mix-ups/store.ts";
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
  const pick = usePicked<LessonRedo>();

  return (
    ctx: FullCtx,
    lessonId: string,
    run: Run,
    header: (place?: Place) => ReactNode,
    setAnswered: (run: Run | null) => void,
  ): ReactNode => {
    if (!run.redo?.length || !data || !grammar) return null;
    const key = `${lessonId}:${run.part}:${run.redone}:${run.redo.length}`;
    const item = pick(key, () => lessonRedo(ctx, run, data, grammar, allPairs(ctx.progress)));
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
          save(lessonId, { run: redone(run, item.redo, right) });
        }}
        onNext={() => setAnswered(null)}
      />
    ) : null;
  };
}
