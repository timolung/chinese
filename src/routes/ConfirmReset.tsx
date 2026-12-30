// Are you sure? Before skipped lessons are put back.

import { ConfirmSheet } from "../ui/ConfirmSheet.tsx";
import { lessons } from "./RoadLevels.tsx";

export function ConfirmReset({ count, onYes, onNo }: { count: number; onYes: () => void; onNo: () => void }) {
  return (
    <ConfirmSheet label="Reset progress" yes="Reset to here" onYes={onYes} onNo={onNo}>
      <p>
        {count === 1 ? "This skipped lesson" : `This lesson and the ${lessons(count - 1)} you skipped after it`} will be to
        do again, and the words new. Lessons you did yourself, and words you have practiced since, stay as they are.
      </p>
    </ConfirmSheet>
  );
}
