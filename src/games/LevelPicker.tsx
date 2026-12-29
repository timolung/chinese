// HSK 1–7+ in one box. Tap a level to turn it on or off, or slide across
// several: the first one touched sets whether the slide turns them on or off.

import { useRef } from "react";
import { paintLevels } from "./paintLevels.ts";

const LEVELS = [1, 2, 3, 4, 5, 6, 7];

export function LevelPicker({
  levels,
  onChange,
}: {
  levels: number[];
  onChange: (levels: number[]) => void;
}) {
  // While a finger is down: what it does, the levels so far, and the last one
  // touched.
  const slide = useRef<{ on: boolean; levels: number[]; at: number } | null>(null);

  const levelAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-level]");
    return el ? Number(el.dataset.level) : null;
  };
  const paint = (level: number | null) => {
    const s = slide.current;
    if (!s || level === null) return;
    // Every level in between too: a quick slide can jump over one.
    let next = s.levels;
    const step = level >= s.at ? 1 : -1;
    for (let l = s.at; l !== level + step; l += step) next = paintLevels(next, l, s.on);
    s.at = level;
    if (next === s.levels) return;
    s.levels = next;
    onChange(next);
  };

  return (
    <div
      role="group"
      aria-label="HSK levels"
      // pan-y: a slide across picks levels, a slide down still scrolls.
      className="flex touch-pan-y select-none divide-x divide-border overflow-hidden rounded-sm border border-border"
      onPointerDown={(e) => {
        const level = levelAt(e.clientX, e.clientY);
        if (level === null) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        slide.current = { on: !levels.includes(level), levels, at: level };
        paint(level);
      }}
      onPointerMove={(e) => slide.current && paint(levelAt(e.clientX, e.clientY))}
      onPointerUp={() => (slide.current = null)}
      onPointerCancel={() => (slide.current = null)}
    >
      {LEVELS.map((n) => {
        const on = levels.includes(n);
        return (
          <button
            key={n}
            type="button"
            data-level={n}
            data-tap="tint"
            aria-pressed={on}
            aria-label={`HSK ${n === 7 ? "7 and up" : n}`}
            // Pointers are handled above; this is for the keyboard.
            onClick={(e) => e.detail === 0 && onChange(paintLevels(levels, n, !on))}
            className={
              "min-h-11 flex-1 text-sm transition-colors duration-200 " +
              (on ? "bg-accent-bg text-accent-fg" : "bg-surface text-text-muted")
            }
          >
            {n === 7 ? "7+" : n}
          </button>
        );
      })}
    </div>
  );
}
