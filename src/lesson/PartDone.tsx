// The stop between two parts of a lesson: leave it for later or go on. Only the
// whole lesson counts as completed and gets an award.

import type { ReactNode } from "react";
import type { Vocab } from "../data/types.ts";
import { BottomBar, PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";
import { wordsThrough, type Run } from "./engine.ts";
import { resultsOf } from "./lessonResults.ts";
import { REVIEW_PART } from "./parts.ts";
import { WordResults } from "./WordResults.tsx";

const NEXT: Record<number, string> = {
  2: "Next, build sentences with them.",
  3: "Next, recall them from the English and translate sentences.",
  4: "Next, a few cards of other words you know, then a quick game.",
  5: "Next, recall them from the English and read a story.",
};

export function PartDone({
  run,
  next,
  town,
  vocabById,
  onStop,
  onNext,
}: {
  run: Run;
  next?: number; // the part to start, from 1; none after a part done again
  town?: ReactNode; // with the building of this part, and the next one to go on from; none without a next
  vocabById: Map<string, Vocab>;
  onStop: () => void;
  onNext?: () => void;
}) {
  const behind = run.words.length - wordsThrough(run);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
          Part {(run.part ?? 0) + 1} complete
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {next
            ? `${NEXT[next]} The words stick better if you come back tomorrow, but you can also go on now.`
            : "Done once more. The lesson stays as it was."}
          {behind > 0 && next && next <= REVIEW_PART
            ? ` ${behind} ${behind === 1 ? "word needs" : "words need"} another go.`
            : ""}
        </p>
      </div>
      {town}
      <WordResults words={resultsOf(run).words} vocabById={vocabById} />
      <BottomBar>
        <button type="button" onClick={onStop} className={next ? SECONDARY_BUTTON : PRIMARY_BUTTON}>
          Back to lessons
        </button>
        {next ? (
          <button type="button" onClick={onNext} className={PRIMARY_BUTTON}>
            Start part {next}
          </button>
        ) : null}
      </BottomBar>
    </div>
  );
}
