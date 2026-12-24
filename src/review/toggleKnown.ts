// The Known button. Tapping it again takes the first tap back, history
// included, until the word is reviewed or the page is reloaded; otherwise
// un-marking a word by accident would lose its whole record.

import { subscribeAuth } from "../data/auth.ts";
import type { ProgressRow } from "../data/types.ts";
import { getProgress, updateProgress } from "../data/useProgress.ts";
import { markLearned, resetToNew } from "./sm2.ts";

const undo = new Map<string, { before: ProgressRow; after: ProgressRow }>();
subscribeAuth(() => undo.clear()); // another account's words

export function toggleKnown(id: string): void {
  const now = getProgress(id);
  const last = undo.get(id);
  undo.delete(id);
  if (
    now &&
    last &&
    now.status === last.after.status &&
    now.last_reviewed === last.after.last_reviewed
  ) {
    // Stars and story counts may have changed since.
    updateProgress(id, (prev) => ({
      ...last.before,
      starred: prev?.starred ?? last.before.starred,
      story_seen_count: prev?.story_seen_count,
      story_last_seen: prev?.story_last_seen,
    }));
    return;
  }
  const after = updateProgress(id, (prev) =>
    now?.status === "learned" ? resetToNew(prev, id) : markLearned(prev, id),
  );
  if (now) undo.set(id, { before: now, after });
}
