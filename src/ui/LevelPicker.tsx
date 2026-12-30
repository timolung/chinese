// HSK 1–7+ in one box, the size of the chips beside it. Tap a level to turn
// it on or off, or slide across several: the first one touched sets whether
// the slide turns them on or off, and sliding back undoes it, past the first
// one too (slideLevels). None on means every level.

import { useRef } from "react";
import { paintLevels, slideLevels } from "./paintLevels.ts";

const LEVELS = [1, 2, 3, 4, 5, 6, 7];

export function LevelPicker({
  levels,
  onChange,
  size = "md",
}: {
  levels: number[];
  onChange: (levels: number[]) => void;
  size?: "sm" | "md";
}) {
  const box = useRef<HTMLDivElement>(null);
  // While a finger is down: the levels before it landed, and the slide so far.
  const slide = useRef<{
    before: number[];
    shown: number[];
    on: boolean;
    from: number;
    dir: number;
    lo: number;
    hi: number;
  } | null>(null);

  // By x alone, so the finger can drift above or below the box; past either
  // end counts as the end.
  const levelAt = (x: number) => {
    const cells = [...(box.current?.children ?? [])] as HTMLElement[];
    if (!cells.length) return null;
    const i = cells.findIndex((c) => x < c.getBoundingClientRect().right);
    return Number(cells[i < 0 ? cells.length - 1 : i].dataset.level);
  };
  const paint = (level: number | null) => {
    const s = slide.current;
    if (!s || level === null) return;
    if (!s.dir && level !== s.from) s.dir = level > s.from ? 1 : -1;
    s.lo = Math.min(s.lo, level);
    s.hi = Math.max(s.hi, level);
    const next = slideLevels(s.before, { ...s, to: level });
    if (next.join() === s.shown.join()) return;
    s.shown = next;
    onChange(next);
  };

  return (
    // The padding is the touch area (44 px); the box inside is drawn smaller.
    <div
      className="-my-2 touch-pan-y select-none py-2"
      onPointerDown={(e) => {
        const level = levelAt(e.clientX);
        if (level === null) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        slide.current = {
          before: levels,
          shown: levels,
          on: !levels.includes(level),
          from: level,
          dir: 0,
          lo: level,
          hi: level,
        };
        paint(level);
      }}
      onPointerMove={(e) => slide.current && paint(levelAt(e.clientX))}
      onPointerUp={() => (slide.current = null)}
      onPointerCancel={() => (slide.current = null)}
    >
      <div
        ref={box}
        role="group"
        aria-label="HSK levels"
        className="flex overflow-hidden rounded-sm border border-border"
      >
        {LEVELS.map((n, i) => {
          const on = levels.includes(n);
          // A run of levels on reads as one block: outlined along its top and
          // bottom, and at the sides only where it ends. Shadows, the first on
          // top, so the line between two levels doesn't cut the outline.
          const outline = [
            "inset 0 1px var(--accent)",
            "inset 0 -1px var(--accent)",
            ...(levels.includes(n - 1) ? [] : ["inset 1px 0 var(--accent)"]),
            ...(levels.includes(n + 1) ? [] : ["inset -1px 0 var(--accent)"]),
          ];
          const divider = i > 0 ? ["inset 1px 0 var(--border)"] : [];
          const boxShadow = [...(on ? outline : []), ...divider].join(", ");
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
              style={{ boxShadow }}
              className={
                "flex-1 transition-colors duration-200 " +
                (size === "sm" ? "py-1 text-[11px] " : "py-1.5 text-xs ") +
                (i === 0 ? "rounded-l-sm " : i === LEVELS.length - 1 ? "rounded-r-sm " : "") +
                (on ? "bg-accent-bg font-medium text-accent-fg" : "bg-surface text-text-muted")
              }
            >
              {n === 7 ? "7+" : n}
            </button>
          );
        })}
      </div>
    </div>
  );
}
