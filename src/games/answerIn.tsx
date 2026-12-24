// Which language the answers are in, for every game. The question is the
// other one. "Default" lets each game use the one that suits it best.

import { useState, useSyncExternalStore } from "react";
import { Chip } from "../ui/Chip.tsx";

export type AnswerIn = "english" | "chinese";

const KEY = "games.answerIn.v1";

const CHOICES = [
  ["default", "Default"],
  ["english", "English"],
  ["chinese", "Chinese"],
] as const;
type Choice = (typeof CHOICES)[number][0];

function saved(): Choice {
  try {
    const raw = localStorage.getItem(KEY);
    return CHOICES.find(([key]) => key === raw)?.[0] ?? "default";
  } catch {
    return "default";
  }
}

export function getAnswerIn(gameDefault: AnswerIn): AnswerIn {
  const choice = saved();
  return choice === "default" ? gameDefault : choice;
}

const subs = new Set<() => void>();
const subscribe = (fn: () => void) => {
  subs.add(fn);
  return () => void subs.delete(fn);
};

// Keeps up when it is changed on the same page.
export function useAnswerIn(gameDefault: AnswerIn): AnswerIn {
  return useSyncExternalStore(subscribe, () => getAnswerIn(gameDefault));
}

export function AnswerInBar() {
  const [value, setValue] = useState(saved);
  const choose = (next: Choice) => {
    setValue(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* not saved */
    }
    for (const s of subs) s();
  };
  return (
    <section aria-label="Answers" className="space-y-2">
      <p className="text-xs text-text-dim">Answer in</p>
      <div className="flex flex-wrap gap-2">
        {CHOICES.map(([key, label]) => (
          <Chip key={key} label={label} active={value === key} onClick={() => choose(key)} />
        ))}
      </div>
    </section>
  );
}
