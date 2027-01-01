// The part to do now, made the most obvious thing in its town: a white disc with a pulsing ring
// behind the building and a pill in place of its sign, together one button, and a panda that may
// have something to say. Quiet, it is an outline that keeps still: something else comes first.

import type { CSSProperties, ReactNode } from "react";
import { build, widthOf } from "./kit.ts";
import { WIDTH } from "./layouts.ts";

export type Stop = {
  label: string; // for the button: "Start"
  hint: string; // smaller, under it: the part
  name: string; // the whole of it, for a screen reader
  onStart: () => void;
  says?: ReactNode; // in the panda's speech bubble
  quiet?: boolean;
  halt?: boolean; // the panda holds a stop sign and the part is gray, but can still be tapped
};

const radius = (building: string) => Math.max(50, widthOf(building) / 2 + 6);
const SPEECH = 142; // the room a bubble takes on the smallest phone

// Which side of the building the panda is on: by the road, unless its speech has no room there.
export const sideFor = (x: number, road: number, speaks: boolean): number => {
  const edge = x + road * (pandaFrom(50) - 19 + SPEECH);
  return speaks && (edge < 0 || edge > WIDTH) ? -road : road;
};
export const pandaFrom = (r: number) => r + 15; // from the middle of the building to the middle of the panda
export const pandaAt = (building: string) => pandaFrom(radius(building));

const UP = 19; // from the base of the building to the middle of the disc
const SIGN = 7; // from the base down to the button

// One button: the disc with the plan of the building, and the pill with its name below.
export function StartButton({ building, x, y, at, label, hint, name, onStart, quiet, halt }: Stop & {
  building: string;
  x: number;
  y: number;
  at: (x: number, y: number) => CSSProperties;
}) {
  const r = radius(building);
  const cy = y - UP;
  return (
    <button type="button" onClick={onStart} aria-label={name} data-tap="glint"
      className={`absolute z-1 aspect-square -translate-1/2 rounded-full [--drop:var(--drop-clay)] ${halt ? "[--mark:var(--text-dim)]" : ""}`}
      style={{ ...at(x, cy), width: `${((2 * r) / WIDTH) * 100}%` }}>
      <svg viewBox={`${x - r} ${cy - r} ${2 * r} ${2 * r}`} aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
        <ellipse cx={x} cy={y + r - 24} rx={r} ry="10" fill="var(--cast)" />
        {quiet ? null : <circle cx={x} cy={cy} r={r} className="town-ring" fill="none" stroke="var(--stop)" strokeWidth="4" />}
        <circle cx={x} cy={cy} r={r} fill={halt ? "var(--surface-raised)" : "var(--surface)"} stroke={quiet ? "var(--border-hover)" : "var(--stop)"} strokeWidth={quiet ? 2 : 5} />
        {quiet ? null : <circle cx={x} cy={cy} r={r + 3.5} fill="none" stroke="var(--on-stop)" strokeWidth="2.5" />}
        <g className="town-plan" dangerouslySetInnerHTML={{ __html: build(building, x, y, 3) }} />
        <circle cx={x} cy={cy} r={r + (quiet ? 1 : 4.75)} fill="none" className="tap-part" />
      </svg>
      <span style={{ top: `${((r + UP + SIGN) / (2 * r)) * 100}%` }}
        className={`tap-part absolute left-1/2 flex min-h-12 min-w-29 -translate-x-1/2 flex-col justify-center rounded-full px-3.5 py-1 text-center leading-tight ${halt ? "border border-border-hover bg-surface-raised text-text-muted" : quiet ? "border border-border-hover bg-surface text-text" : "border-2 border-[var(--on-stop)] bg-[var(--stop)] text-[var(--on-stop)] shadow-md"}`}>
        <span className="block font-semibold">{label}</span>
        <span className="block text-xs whitespace-nowrap">{hint}</span>
      </span>
    </button>
  );
}

// Over the panda, from its inner side outwards, with the tail above its head.
export function Speech({ side, children }: { side: number; children: ReactNode }) {
  return (
    <span className={`absolute bottom-[calc(100%+0.4rem)] ${side > 0 ? "left-0" : "right-0"}`}>
      {children}
      <span aria-hidden="true" className={`absolute -bottom-1.5 size-3 rotate-45 border-r border-b border-highlight-border bg-surface ${side > 0 ? "left-3.5" : "right-3.5"}`} />
    </span>
  );
}
