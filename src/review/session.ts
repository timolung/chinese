// Review session state (Zustand).
// Drives the flow: queue → flip → rate → next → done.

import { create } from "zustand";
import type { Rating } from "./sm2.ts";
import type { ReviewMode } from "./queries.ts";

export type RatingEvent = { id: string; rating: Rating };

export type SessionState = {
  mode: ReviewMode | null;
  queue: string[]; // vocab ids
  index: number;
  flipped: boolean;
  reviewed: number;
  correct: number;
  startedAt: number;
  // Set when the last card is rated; freezes the session timer.
  finishedAt: number | null;
  // Cards re-queued by "again" go to the end of the current session.
  relapses: Set<string>;
  // Every rating event, in order. A card with an "again" appears
  // multiple times; the last entry per id is its final outcome.
  log: RatingEvent[];
};

type Actions = {
  start: (queue: string[], mode: ReviewMode) => void;
  flip: () => void;
  recordRating: (rating: Rating) => void;
  advance: () => void;
  requeueCurrent: () => void;
  reset: () => void;
};

export const useSession = create<SessionState & Actions>((set, get) => ({
  mode: null,
  queue: [],
  index: 0,
  flipped: false,
  reviewed: 0,
  correct: 0,
  startedAt: 0,
  finishedAt: null,
  relapses: new Set(),
  log: [],

  start(queue, mode) {
    set({
      mode,
      queue,
      index: 0,
      flipped: false,
      reviewed: 0,
      correct: 0,
      startedAt: Date.now(),
      finishedAt: null,
      relapses: new Set(),
      log: [],
    });
  },

  flip() {
    set({ flipped: true });
  },

  recordRating(rating) {
    const { reviewed, correct, queue, index, relapses, log } = get();
    const id = queue[index];
    const nextRelapses = new Set(relapses);
    if (rating === "again") nextRelapses.add(id);
    set({
      reviewed: reviewed + 1,
      correct: correct + (rating !== "again" ? 1 : 0),
      relapses: nextRelapses,
      log: [...log, { id, rating }],
    });
  },

  advance() {
    const { queue, index, relapses } = get();
    const currentId = queue[index];
    // Push an "again" card back to the end of the queue so it repeats
    // once more this session.
    if (relapses.has(currentId)) {
      const nextRelapses = new Set(relapses);
      nextRelapses.delete(currentId);
      set({
        queue: [...queue, currentId],
        index: index + 1,
        flipped: false,
        relapses: nextRelapses,
      });
    } else {
      set({
        index: index + 1,
        flipped: false,
        finishedAt: index + 1 >= queue.length ? Date.now() : null,
      });
    }
  },

  requeueCurrent() {
    const { queue, index } = get();
    const id = queue[index];
    set({ queue: [...queue, id], index: index + 1, flipped: false });
  },

  reset() {
    set({
      mode: null,
      queue: [],
      index: 0,
      flipped: false,
      reviewed: 0,
      correct: 0,
      startedAt: 0,
      finishedAt: null,
      relapses: new Set(),
      log: [],
    });
  },
}));

// Rated "Again" this session. The word then stays due tomorrow however it is
// rated when it comes back round.
export function missedThisSession(s: Pick<SessionState, "log">, id: string): boolean {
  return s.log.some((e) => e.id === id && e.rating === "again");
}

export function isComplete(s: SessionState): boolean {
  return s.queue.length > 0 && s.index >= s.queue.length;
}
