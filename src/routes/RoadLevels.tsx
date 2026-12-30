// The HSK levels along the road, with how many lessons are left or were skipped. Tapping one goes
// to its first.

import { BottomSheet } from "../ui/BottomSheet.tsx";
import type { RoadLevel } from "./lessonRoad.ts";

export const levelName = (level: number): string => `HSK ${level === 7 ? "7+" : level}`;

export const lessons = (n: number): string => `${n.toLocaleString()} ${n === 1 ? "lesson" : "lessons"}`;

const ROW = "flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border px-4 py-2 text-left";

export function RoadLevels({ levels, seen, onGo, onTest, onClose }: {
  levels: RoadLevel[];
  seen: number; // the level on screen
  onGo: (at: number) => void;
  onTest?: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheet label="HSK levels" onClose={onClose}>
      <div className="space-y-2">
        <h1 className="mb-4 font-display text-2xl font-medium">HSK levels</h1>
        {levels.map(({ level, at, left, skipped }) => (
          <button key={level} type="button" onClick={() => onGo(at)} data-tap="drop"
            className={`${ROW} ${level === seen ? "border-accent-border bg-accent-bg text-accent-fg" : "border-border bg-surface text-text"}`}>
            <span className="font-medium">{levelName(level)}</span>
            <span className="text-sm">{left ? `${lessons(left)} to go` : `${lessons(skipped)} skipped`}</span>
          </button>
        ))}
        {onTest ? (
          <div className="pt-3">
            <button type="button" onClick={onTest} data-tap="drop" className={`${ROW} border-border bg-surface text-text`}>
              <span className="font-medium">Test my level</span>
              <span className="text-sm text-text-muted">about 2 minutes</span>
            </button>
          </div>
        ) : null}
      </div>
    </BottomSheet>
  );
}
