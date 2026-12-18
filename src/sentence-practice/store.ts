// Sentence practice session (Zustand). Separate from review/session.ts;
// never writes word progress. Lives only for the browser session.

import { create } from "zustand";
import type { Deck, Grade, Item, Result } from "./types.ts";

type State = {
  deck: Deck | null;
  items: Item[];
  index: number;
  results: Result[];
  startedAt: number;
  finishedAt: number | null;
};

type Actions = {
  start: (deck: Deck, items: Item[]) => void;
  // Record the current item's grade; optionally append a re-queue item.
  answer: (grade: Grade, picked?: string, requeue?: Item | null) => void;
  next: () => void;
  reset: () => void;
};

const empty: State = {
  deck: null,
  items: [],
  index: 0,
  results: [],
  startedAt: 0,
  finishedAt: null,
};

export const usePracticeSession = create<State & Actions>((set, get) => ({
  ...empty,
  start(deck, items) {
    set({ ...empty, deck, items, startedAt: Date.now() });
  },
  answer(grade, picked, requeue) {
    const { items, index, results } = get();
    const item = items[index];
    if (!item || results.length > index) return; // already answered
    const nextItems = requeue ? [...items, requeue] : items;
    set({
      items: nextItems,
      results: [...results, { item, grade, picked }],
      finishedAt: index + 1 >= nextItems.length ? Date.now() : null,
    });
  },
  next() {
    set({ index: get().index + 1 });
  },
  reset() {
    set(empty);
  },
}));

export function isAnswered(s: State): boolean {
  return s.results.length > s.index;
}

export function isDone(s: State): boolean {
  return s.items.length > 0 && s.index >= s.items.length;
}
