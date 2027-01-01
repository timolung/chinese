// A band of white and the color of its drop sweeps over, like light on a sword. With a star, one
// flares as the band gets to the edge. What is made of several parts, marked .tap-part, moves and
// shines as one. The star is on the first part, or on a .tap-star beside the tapped thing.

import { lessMotion } from "./lessMotion.ts";
import { roundPath, shrinkTo, starPath, type Box } from "./shape.ts";

const PRESS_MS = 150;
const SWEEP_MS = 280;
const STAR_DELAY_MS = 140;
const STAR_MS = 300;
const STAR = 21; // px from its middle to a point
const TILT = 22; // degrees
const COLOR = "var(--drop)";
const WHITE = "var(--on-stop)";

export function shine(el: HTMLElement, withStar: boolean): Animation[] {
  const marked = [...el.querySelectorAll(".tap-part")];
  const shapes = marked.length ? marked : [el];
  const parts = shapes.map((part) => boxIn(el, part));
  const outline = parts.map((p, i) => roundPath(p, shapes[i] instanceof SVGElement ? undefined : parseFloat(getComputedStyle(shapes[i]).borderTopLeftRadius)));
  const left = Math.min(...parts.map((p) => p.x));
  const top = Math.min(...parts.map((p) => p.y));
  const width = Math.max(...parts.map((p) => p.x + p.width)) - left;
  const height = Math.max(...parts.map((p) => p.y + p.height)) - top;

  const layer = add(el, { inset: "0" });
  layer.setAttribute("aria-hidden", "true");
  const inside = add(layer, { inset: "0", clipPath: `path("${outline.join("")}")` });
  const running: Animation[] = [];

  if (lessMotion()) {
    const tint = add(inside, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, background: COLOR });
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
    band(0, wide * 1.9, COLOR, 0.45);
    band(0, wide, WHITE, 0.85);
    band(-wide * 1.35, wide * 0.22, WHITE, 0.7);
    const far = width / 2 + height * 0.35 + 30;
    running.push(bands.animate([{ translate: `${-far}px` }, { translate: `${far}px` }], {
      duration: SWEEP_MS, easing: "cubic-bezier(0.45, 0.05, 0.35, 1)", fill: "both",
    }));

    if (withStar) running.push(flare(el, layer, parts[0]));
  }
  void Promise.allSettled(running.map((a) => a.finished)).then(() => layer.remove());
  return running;
}

function flare(el: HTMLElement, layer: HTMLElement, first: Box): Animation {
  const beside = el.parentElement!.querySelector<HTMLElement>(":scope > .tap-star");
  const host = beside ? el.parentElement! : layer;
  const { x, y, width, height } = beside ? boxIn(host, beside) : first;
  const [right, down] = beside ? [0.7, 0.5] : [0.85, 0.15];
  const star = add(host, { left: `${x + width * right}px`, top: `${y + height * down}px` });
  for (const [size, background] of [[STAR, COLOR], [STAR * 0.72, WHITE]] as const)
    add(star, { left: `${-size}px`, top: `${-size}px`, width: `${size * 2}px`, height: `${size * 2}px`, background, clipPath: `path("${starPath(size)}")` });
  const run = star.animate(
    [{ transform: "scale(0) rotate(-40deg)" }, { transform: "scale(1)", offset: 0.35 }, { transform: "scale(0) rotate(25deg)" }],
    { duration: STAR_MS, delay: STAR_DELAY_MS, easing: "ease-out", fill: "both" },
  );
  void Promise.allSettled([run.finished]).then(() => star.remove());
  return run;
}

// Where something is, for a child of the element.
function boxIn(el: HTMLElement, part: Element): Box {
  const from = el.getBoundingClientRect();
  const { x, y, width, height } = part.getBoundingClientRect();
  return { x: x - from.x - el.clientLeft, y: y - from.y - el.clientTop, width, height };
}

function add(parent: HTMLElement, style: Partial<CSSStyleDeclaration>): HTMLElement {
  const e = document.createElement("span");
  Object.assign(e.style, { position: "absolute", pointerEvents: "none", ...style });
  return parent.appendChild(e);
}
