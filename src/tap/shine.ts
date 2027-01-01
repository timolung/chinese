// For the lesson to do now: a band of white and clay sweeps over it and a star flares as the
// band gets to the edge, like light on a sword. It may be made of several round parts, marked
// .tap-part: they move and shine as one.

import { lessMotion } from "./lessMotion.ts";
import { roundPath, shrinkTo, starPath, type Box } from "./shape.ts";

const PRESS_MS = 150;
const SWEEP_MS = 280;
const STAR_DELAY_MS = 140;
const STAR_MS = 300;
const STAR = 21; // px from its middle to a point
const TILT = 22; // degrees
const CLAY = "var(--drop-clay)";
const WHITE = "var(--on-stop)";

export function shine(el: HTMLElement): Animation[] {
  const from = el.getBoundingClientRect();
  const parts: Box[] = [...el.querySelectorAll(".tap-part")].map((part) => {
    const { x, y, width, height } = part.getBoundingClientRect();
    return { x: x - from.x, y: y - from.y, width, height };
  });
  const left = Math.min(...parts.map((p) => p.x));
  const top = Math.min(...parts.map((p) => p.y));
  const width = Math.max(...parts.map((p) => p.x + p.width)) - left;
  const height = Math.max(...parts.map((p) => p.y + p.height)) - top;

  const layer = add(el, { inset: "0" });
  layer.setAttribute("aria-hidden", "true");
  const inside = add(layer, { inset: "0", clipPath: `path("${parts.map(roundPath).join("")}")` });
  const running: Animation[] = [];

  if (lessMotion()) {
    const tint = add(inside, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, background: CLAY });
    running.push(tint.animate([{ opacity: 0.32 }, { opacity: 0 }], { duration: SWEEP_MS, fill: "both" }));
  } else {
    const small = shrinkTo(width);
    running.push(el.animate([{ scale: 1 }, { scale: small, offset: 0.33 }, { scale: 1 }], { duration: PRESS_MS, easing: "ease-out" }));

    const tilted = add(inside, { left: `${left + width / 2}px`, top: `${top + height / 2}px`, rotate: `${TILT}deg` });
    const bands = add(tilted, {});
    const wide = Math.max(20, Math.min(40, width * 0.22));
    const tall = width + height;
    const band = (x: number, w: number, background: string, opacity: number) =>
      add(bands, { left: `${x - w / 2}px`, top: `${-tall}px`, width: `${w}px`, height: `${tall * 2}px`, background, opacity: `${opacity}` });
    band(0, wide * 1.9, CLAY, 0.45);
    band(0, wide, WHITE, 0.85);
    band(-wide * 1.35, wide * 0.22, WHITE, 0.7);
    const far = width / 2 + height * 0.35 + 30;
    running.push(bands.animate([{ translate: `${-far}px` }, { translate: `${far}px` }], {
      duration: SWEEP_MS, easing: "cubic-bezier(0.45, 0.05, 0.35, 1)", fill: "both",
    }));

    // On the upper right of the first part, the round one.
    const [round] = parts;
    const star = add(layer, { left: `${round.x + round.width * 0.85}px`, top: `${round.y + round.height * 0.15}px` });
    for (const [size, background] of [[STAR, CLAY], [STAR * 0.72, WHITE]] as const)
      add(star, { left: `${-size}px`, top: `${-size}px`, width: `${size * 2}px`, height: `${size * 2}px`, background, clipPath: `path("${starPath(size)}")` });
    running.push(star.animate(
      [{ transform: "scale(0) rotate(-40deg)" }, { transform: "scale(1)", offset: 0.35 }, { transform: "scale(0) rotate(25deg)" }],
      { duration: STAR_MS, delay: STAR_DELAY_MS, easing: "ease-out", fill: "both" },
    ));
  }
  void Promise.allSettled(running.map((a) => a.finished)).then(() => layer.remove());
  return running;
}

function add(parent: HTMLElement, style: Partial<CSSStyleDeclaration>): HTMLElement {
  const e = document.createElement("span");
  Object.assign(e.style, { position: "absolute", pointerEvents: "none", ...style });
  return parent.appendChild(e);
}
