// One part of a lesson that is done, from its building in the town: do it again, and the words.

import { vocabById } from "../data/useVocab.ts";
import { PARTS } from "../lesson/engine.ts";
import { wordIdsOf } from "../lesson/lessonRows.ts";
import { PART_NAMES } from "../lesson/parts.ts";
import { WordResults } from "../lesson/WordResults.tsx";
import { MAIN } from "./LessonDetails.tsx";
import { useReplayPart } from "./useReplayPart.ts";

export function LessonPartDetails({ id, part }: { id: string; part: number }) {
  const replay = useReplayPart();
  const words = wordIdsOf(id).filter((w) => vocabById().has(w));
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-medium">{PART_NAMES[part]}</h1>
        <p className="mt-2 text-sm text-text-muted">Part {part + 1} of {PARTS} · Done</p>
      </div>
      <button type="button" onClick={() => replay(id, part)} className={MAIN}>Redo this part</button>
      <WordResults words={words.map((w) => ({ id: w, misses: null, aside: false }))} vocabById={vocabById()} />
    </div>
  );
}
