// Fixed bottom bar to self-grade an answer: Missed / Close / Got it.

import type { Grade } from "./types.ts";

const GRADES: Array<[Grade, string, string]> = [
  [
    "wrong",
    "Missed",
    "border-[var(--warn)]/50 bg-[var(--warn)]/15 text-[var(--warn)]",
  ],
  [
    "close",
    "Close",
    "border-[var(--highlight)]/50 bg-[var(--highlight)]/15 text-[var(--highlight)]",
  ],
  [
    "correct",
    "Got it",
    "border-[var(--accent)]/50 bg-[var(--accent)]/15 text-[var(--accent)]",
  ],
];

export function GradeBar({ onGrade }: { onGrade: (grade: Grade) => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 backdrop-blur">
      <div
        className="mx-auto grid max-w-3xl grid-cols-3 gap-2 px-4 pt-4"
        style={{
          paddingBottom: "calc(1rem + env(safe-area-inset-bottom))",
        }}
      >
        {GRADES.map(([g, label, cls]) => (
          <button
            key={g}
            onClick={() => onGrade(g)}
            className={`rounded-lg border py-3 text-sm font-medium ${cls}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
