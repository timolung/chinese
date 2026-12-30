// Are you sure? Before skipped lessons are put back.

import { BottomSheet } from "../ui/BottomSheet.tsx";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "../ui/BottomBar.tsx";
import { lessons } from "./RoadLevels.tsx";

export function ConfirmReset({ count, onYes, onNo }: { count: number; onYes: () => void; onNo: () => void }) {
  return (
    <BottomSheet label="Reset progress" raised onClose={onNo}>
      <div className="space-y-4">
        <h1 className="font-display text-xl font-medium">Are you sure?</h1>
        <p className="text-sm text-text-muted">
          {count === 1 ? "This skipped lesson" : `This lesson and the ${lessons(count - 1)} you skipped after it`} will be
          to do again, and the words new. Lessons you did yourself, and words you have practiced since, stay as they are.
        </p>
        <div className="flex gap-2">
          <button type="button" onClick={onNo} className={SECONDARY_BUTTON}>Cancel</button>
          <button type="button" onClick={onYes} className={PRIMARY_BUTTON}>Reset to here</button>
        </div>
      </div>
    </BottomSheet>
  );
}
