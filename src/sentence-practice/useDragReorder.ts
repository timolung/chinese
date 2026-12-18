// Pointer-based drag to reorder tiles (works on iOS, unlike native
// HTML5 drag-and-drop). Pointer capture sits on the container, which
// never moves, because reordering moves the tile DOM nodes and that can
// drop capture mid-drag. A press that moves < THRESHOLD px is a tap.

import { useRef, useState } from "react";

const THRESHOLD = 8;

export function useDragReorder<T>(
  items: T[],
  setItems: (next: T[]) => void,
  onTap: (pos: number) => void,
) {
  const els = useRef<(HTMLElement | null)[]>([]);
  const drag = useRef<{ pos: number; x: number; y: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);

  // Slot whose box contains the point, else the one with nearest centre.
  function slotAt(x: number, y: number): number {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < items.length; i++) {
      const el = els.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return i;
      const d = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  function end() {
    drag.current = null;
    setDragging(null);
  }

  const container = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const tile = (e.target as HTMLElement).closest<HTMLElement>("[data-pos]");
      if (!tile) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { pos: Number(tile.dataset.pos), x: e.clientX, y: e.clientY, moved: false };
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const d = drag.current;
      if (!d) return;
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < THRESHOLD) return;
        d.moved = true;
        setDragging(d.pos);
      }
      const to = slotAt(e.clientX, e.clientY);
      if (to < 0 || to === d.pos) return;
      const next = items.slice();
      const [moved] = next.splice(d.pos, 1);
      next.splice(to, 0, moved);
      d.pos = to;
      setDragging(to);
      setItems(next);
    },
    onPointerUp: () => {
      const d = drag.current;
      end();
      if (d && !d.moved) onTap(d.pos);
    },
    onPointerCancel: end,
  };

  function tile(pos: number) {
    return {
      "data-pos": pos,
      ref: (el: HTMLElement | null) => {
        els.current[pos] = el;
      },
    };
  }

  return { container, tile, dragging };
}
