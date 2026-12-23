// Which language the answers are in, for every game. The question is the
// other one.

import { useState } from "react";
import { Chip } from "../ui/Chip.tsx";

export type AnswerIn = "english" | "chinese";

const KEY = "games.answerIn.v1";

export function getAnswerIn(): AnswerIn {
  try {
    return localStorage.getItem(KEY) === "chinese" ? "chinese" : "english";
  } catch {
    return "english";
  }
}

export function AnswerInBar() {
  const [value, setValue] = useState(getAnswerIn);
  const choose = (next: AnswerIn) => {
    setValue(next);
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* not saved */
    }
  };
  return (
    <section aria-label="Answers" className="space-y-2">
      <p className="text-xs text-text-dim">Answer in</p>
      <div className="flex flex-wrap gap-2">
        <Chip label="English" active={value === "english"} onClick={() => choose("english")} />
        <Chip label="Chinese" active={value === "chinese"} onClick={() => choose("chinese")} />
      </div>
    </section>
  );
}
