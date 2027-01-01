// How the whole app reacts to a tap. One listener for every button and link, so
// a new one needs nothing. The motion starts when the finger lands and always
// plays to its end: a quick tap is over before a :active style can be seen.
//
// data-tap says how it moves; without one it shrinks and springs back.
//   drop  a tile that opens something: also a drop from the finger
//   tint  words in a text, rows in a list: a tint, nothing moves
//   card  a link stretched over its card with ::after: a tint on that
//   shape what has no box of its own, a drawing: it shrinks and flashes in its outline
//   none  nothing, for what is dragged
//         data-shape is its id, as a button lies over it, and the flash is the .tap-flash in it
//   shine a great lesson: a band of light (shine.ts)
//   glint the lesson to do now and a perfect one: the same, and a star
// data-sound says what it sounds like; without one it is silent.
//   open  going somewhere
//   pick  a tab or a switch

import { getSoundOn } from "../settings/useSoundPref.ts";
import { playNote, withAudio } from "../feedback/audio.ts";
import { lessMotion } from "./lessMotion.ts";
import { dropSize, shrinkTo } from "./shape.ts";
import { shine } from "./shine.ts";
import { TAP_NOTES, type TapSound } from "./tapNotes.ts";

const PRESS_MS = 150;
const TINT_MS = 220;
const DROP_MS = 300;
const DROP_OPACITY = 0.32;
const FADE = [{ opacity: DROP_OPACITY }, { opacity: DROP_OPACITY, offset: 0.4 }, { opacity: 0 }];
// A tile opens no sooner than this after the finger lands, so its drop is seen.
const DROP_SEEN_MS = 120;
const SHINE_SEEN_MS = 180;
const GLINT_SEEN_MS = 240; // until the star is out
const SEEN_MS: Record<string, number> = { drop: DROP_SEEN_MS, shape: DROP_SEEN_MS, shine: SHINE_SEEN_MS, glint: GLINT_SEEN_MS };

const TAPPABLE = "button, a[href], summary, [role=button], [data-tap]";

let running: Animation[] = [];
let downAt = -Infinity;
let opening = false;

const tappable = (e: Event): HTMLElement | null => {
  const el = e.target instanceof Element ? e.target.closest<HTMLElement>(TAPPABLE) : null;
  return el?.matches(":disabled") ? null : el;
};

function onDown(e: PointerEvent): void {
  running = [];
  downAt = performance.now();
  const el = tappable(e);
  const kind = el?.dataset.tap;
  if (!el || kind === "none") return;
  if (kind === "shape") return pressShape(document.getElementById(el.dataset.shape!)!);
  if (kind === "shine" || kind === "glint") return void running.push(...shine(el, kind === "glint"));
  // Links within a line of text can't shrink.
  if (kind === "tint" || kind === "card" || getComputedStyle(el).display === "inline") {
    const pseudoElement = kind === "card" ? "::after" : undefined;
    const tint = getComputedStyle(el).getPropertyValue("--tap-tint");
    animate(el, [{ backgroundColor: tint }, {}], { duration: TINT_MS, pseudoElement });
    return;
  }
  if (lessMotion()) return;
  const box = el.getBoundingClientRect();
  // `scale`, not `transform`: an answer pops and shakes with that one.
  shrink(el, box.width);
  if (kind === "drop") drop(el, e.clientX - box.left, e.clientY - box.top, box);
}

function shrink(el: HTMLElement, width: number): void {
  animate(el, [{ scale: 1 }, { scale: shrinkTo(width), offset: 0.33 }, { scale: 1 }], {
    duration: PRESS_MS,
  });
}

function pressShape(shape: HTMLElement): void {
  const flash = shape.querySelector<HTMLElement>(".tap-flash");
  if (flash) animate(flash, FADE, { duration: DROP_MS, easing: "linear" });
  if (!lessMotion()) shrink(shape, shape.getBoundingClientRect().width);
}

function animate(el: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions): void {
  running.push(el.animate(frames, { easing: "ease-out", ...options }));
}

// The circle is the tile's ::after (index.css). It spreads fast, stays while the
// page may still change, then fades.
function drop(el: HTMLElement, x: number, y: number, box: DOMRect): void {
  el.style.setProperty("--drop-x", `${x}px`);
  el.style.setProperty("--drop-y", `${y}px`);
  el.style.setProperty("--drop-size", `${dropSize(x, y, box.width, box.height)}px`);
  const shared = { duration: DROP_MS, pseudoElement: "::after" };
  animate(el, [{ scale: 0.12 }, { scale: 1 }], {
    ...shared,
    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
  });
  animate(el, FADE, {
    ...shared,
    easing: "linear",
  });
}

// The touch became a scroll or a drag.
function onCancel(): void {
  for (const a of running) a.cancel();
  running = [];
}

function onClick(e: MouseEvent): void {
  const el = tappable(e);
  if (!el || !e.isTrusted) return; // ours, from below
  const seen = SEEN_MS[el.dataset.tap ?? ""];
  if (seen && opening) return stop(e); // a second tap while it opens
  const sound = el.dataset.sound;
  if (sound) tapSound(sound === "open" ? "open" : pickSound(el));

  const wait = (seen ?? 0) - (performance.now() - downAt);
  const newTab = e.metaKey || e.ctrlKey || e.shiftKey;
  if (wait <= 0 || newTab || lessMotion()) return;
  stop(e);
  opening = true;
  setTimeout(() => {
    opening = false;
    el.click();
  }, wait);
}

function stop(e: Event): void {
  e.preventDefault();
  e.stopImmediatePropagation();
}

// What it was before this tap changes it.
function pickSound(el: HTMLElement): TapSound {
  const was = el.getAttribute("aria-checked");
  return was === null ? "pick" : was === "true" ? "off" : "on";
}

export function tapSound(sound: TapSound): void {
  if (!getSoundOn("taps")) return;
  withAudio((c) => {
    for (const note of TAP_NOTES[sound]) playNote(c, note);
  });
}

// Call once, before React listens, so a tile can hold its tap back.
export function startTapFeedback(): void {
  const early = { capture: true, passive: true };
  window.addEventListener("pointerdown", onDown, early);
  window.addEventListener("pointercancel", onCancel, early);
  window.addEventListener("click", onClick, { capture: true });
}
