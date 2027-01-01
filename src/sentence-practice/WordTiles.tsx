// The sentence being built and the words to build it from. Tap a word to add it at the end or take it
// out again, or drag it: into any place, around, or back down.

import type { ReactNode } from "react";
import { useWordDrag } from "./useWordDrag.ts";

const TILE =
  "zh inline-flex h-[4.75rem] items-center justify-center rounded-md border px-3 text-2xl transition-colors disabled:cursor-default select-none [-webkit-touch-callout:none]";
const HELD = " z-30 cursor-grabbing shadow-lg";
const GAP = "h-[4.75rem] rounded-md border border-dashed";

export function WordTiles({
  count,
  label,
  placed,
  onPlace,
  onAdd,
  done,
  shown,
  isDecoy,
}: {
  count: number;
  label: (word: number) => ReactNode;
  placed: number[];
  onPlace: (next: number[]) => void;
  onAdd: (word: number) => void; // also when it is dragged in
  done: boolean; // checked: only what was built, and it can't be changed
  shown: boolean; // whether that is shown
  isDecoy: (word: number) => boolean;
}) {
  const { area, box, handlers, drag } = useWordDrag(placed, (word, slot) => {
    const next = placed.filter((i) => i !== word);
    if (slot !== null) next.splice(slot, 0, word);
    onPlace(next);
    if (slot !== null && !placed.includes(word)) onAdd(word);
  });
  const used = new Set(placed);
  const others = placed.filter((i) => i !== drag?.word);
  // Out of the row, where it was picked up; useWordDrag.ts moves it from there.
  const held = (word: number) =>
    drag?.word === word ? { position: "absolute" as const, left: drag.left, top: drag.top, width: drag.width } : undefined;

  return (
    <div ref={area} className="relative space-y-5" {...(done ? {} : handlers)}>
      {shown ? (
        <div
          ref={box}
          style={{ minHeight: drag?.boxHeight }}
          className={
            "flex min-h-[5.875rem] flex-wrap content-start gap-2 rounded-lg border border-dashed p-2 " +
            (done ? "border-[var(--warn)]" : drag && drag.slot !== null ? "border-accent-border" : "border-border")
          }
        >
          {placed.map((i) => (
            <button
              key={i}
              disabled={done}
              data-word={i}
              data-tap="none"
              onClick={() => onPlace(placed.filter((p) => p !== i))}
              style={held(i) ?? (drag ? { order: 2 * others.indexOf(i) + 1 } : undefined)}
              className={
                TILE +
                " touch-none" +
                (drag?.word === i ? HELD : "") +
                (done && isDecoy(i)
                  ? " animate-wrong border-[var(--warn)]/60 text-[var(--warn)] line-through"
                  : " border-accent-border bg-accent-bg")
              }
            >
              {label(i)}
            </button>
          ))}
          {drag && drag.slot !== null ? (
            <span aria-hidden="true" className={`${GAP} border-accent bg-accent-bg/40`} style={{ order: 2 * drag.slot, width: drag.width }} />
          ) : null}
        </div>
      ) : null}
      {done ? null : (
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: count }, (_, i) => {
            const lifted = drag?.word === i && !used.has(i);
            return [
              lifted ? <span key={`gap${i}`} aria-hidden="true" className={`${GAP} border-border`} style={{ width: drag!.width }} /> : null,
              <button
                key={i}
                disabled={used.has(i)}
                data-word={used.has(i) ? undefined : i}
                onClick={() => {
                  onPlace([...placed, i]);
                  onAdd(i);
                }}
                style={lifted ? held(i) : undefined}
                className={
                  TILE +
                  " touch-none" +
                  (lifted ? HELD : "") +
                  (used.has(i)
                    ? " text-transparent " + (drag?.word === i && drag.slot === null ? "border-dashed border-accent" : "border-border")
                    : " border-border bg-surface hover:border-accent-border")
                }
              >
                {label(i)}
              </button>,
            ];
          })}
        </div>
      )}
    </div>
  );
}
