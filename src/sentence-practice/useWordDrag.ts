// Dragging words between a list and the sentence built from them. The word itself follows the finger,
// a gap in the sentence shows where it would land, and the others slide aside for it. Let go below the
// sentence, it goes back to the list. A press that moves less than THRESHOLD px is a tap.
// Pointer events, as iOS has no native drag and drop. What is touched never moves in the DOM until it is
// let go, or iOS can lose the finger: the gap is placed with the CSS `order`.
//
// Words are [data-word] with their number, and data-placed in the sentence. All are measured from
// `area`, so nothing between it and them may be positioned.

import { useLayoutEffect, useRef, useState } from "react";
import { lessMotion } from "../tap/lessMotion.ts";
import { dropSlot } from "./dropSlot.ts";

const THRESHOLD = 8;
const LIFTED = 1.06; // times its size
const SLIDE_MS = 160;

export type Drag = {
  word: number;
  placed: boolean; // taken from the sentence, not the list
  slot: number | null; // among the other words of the sentence; null: over the list
  left: number;
  top: number;
  width: number;
  boxHeight: number; // of the sentence, which doesn't shrink meanwhile
};

type Held = { pointer: number; el: HTMLElement; x: number; y: number; drag: Drag | null };

const middle = (el: Element) => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};

export function useWordDrag(placed: number[], onDrop: (word: number, slot: number | null) => void) {
  const area = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const held = useRef<Held | null>(null);
  const dropped = useRef(false); // the click after a drag is not a tap
  const before = useRef<{ at: Map<number, { x: number; y: number }>; letGo: number | null } | null>(null);
  const sliding = useRef(new Map<Element, Animation>());
  const [drag, setDrag] = useState<Drag | null>(null);

  const inSentence = () => [...box.current!.querySelectorAll<HTMLElement>("[data-word]")];
  const numberOf = (el: HTMLElement) => Number(el.dataset.word);

  // Where every word is now, to slide from once the page has changed. letGo: the one dropped.
  function remember(letGo: HTMLElement | null) {
    const all = letGo ? [...inSentence(), letGo] : inSentence();
    before.current = { at: new Map(all.map((el) => [numberOf(el), middle(el)])), letGo: letGo && numberOf(letGo) };
  }

  useLayoutEffect(() => {
    const was = before.current;
    before.current = null;
    if (!was || lessMotion()) return;
    for (const a of sliding.current.values()) a.cancel();
    sliding.current.clear();
    const moved = inSentence().filter((el) => numberOf(el) !== held.current?.drag?.word);
    if (was.letGo !== null && !placed.includes(was.letGo))
      moved.push(area.current!.querySelector<HTMLElement>(`[data-word="${was.letGo}"]`)!); // back in the list
    for (const el of moved) {
      const from = was.at.get(numberOf(el));
      if (!from) continue;
      const to = middle(el);
      const [x, y] = [from.x - to.x, from.y - to.y];
      if (Math.hypot(x, y) < 1) continue;
      const letGo = numberOf(el) === was.letGo;
      const start = { transform: `translate(${x}px, ${y}px) scale(${letGo ? LIFTED : 1})`, zIndex: letGo ? 30 : 0 };
      sliding.current.set(el, el.animate([start, { transform: "none", zIndex: start.zIndex }], { duration: SLIDE_MS, easing: "ease-out" }));
    }
  });

  function follow(h: Held, e: React.PointerEvent) {
    const [dx, dy] = [e.clientX - h.x, e.clientY - h.y];
    if (!h.drag) {
      if (Math.hypot(dx, dy) < THRESHOLD) return;
      const word = numberOf(h.el);
      const at = placed.indexOf(word);
      h.drag = {
        word, placed: at >= 0, slot: at >= 0 ? at : null,
        left: h.el.offsetLeft, top: h.el.offsetTop, width: h.el.offsetWidth, boxHeight: box.current!.offsetHeight,
      };
      area.current!.setPointerCapture(h.pointer);
      setDrag(h.drag);
    }
    const { drag } = h;
    h.el.style.transform = `translate(${dx}px, ${dy}px) scale(${LIFTED})`;
    const x = drag.left + drag.width / 2 + dx;
    const y = drag.top + h.el.offsetHeight / 2 + dy;
    const { offsetTop, offsetHeight } = box.current!;
    const others = inSentence().filter((el) => el !== h.el)
      .map((el) => ({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight }));
    const slot = y > offsetTop + offsetHeight ? null : dropSlot(others, x, y);
    if (slot === drag.slot) return;
    remember(null);
    h.drag = { ...drag, slot };
    setDrag(h.drag);
  }

  function letGo(h: Held, drop: boolean) {
    held.current = null;
    if (!h.drag) return;
    dropped.current = true;
    remember(h.el);
    h.el.style.transform = "";
    setDrag(null);
    if (drop) onDrop(h.drag.word, h.drag.slot);
  }

  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (held.current) return; // a second finger
      dropped.current = false;
      const el = (e.target as HTMLElement).closest<HTMLElement>("[data-word]:enabled");
      if (el && e.button === 0) held.current = { pointer: e.pointerId, el, x: e.clientX, y: e.clientY, drag: null };
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (held.current?.pointer === e.pointerId) follow(held.current, e);
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (held.current?.pointer === e.pointerId) letGo(held.current, true);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      if (held.current?.pointer === e.pointerId) letGo(held.current, false);
    },
    // Pressed, then off the words before it became a drag.
    onPointerLeave: () => {
      if (held.current && !held.current.drag) held.current = null;
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (dropped.current) e.stopPropagation();
      dropped.current = false;
    },
  };

  return { area, box, handlers, drag };
}
