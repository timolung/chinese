// The part to do now, made the most obvious thing in its town: a white disc with a pulsing ring
// behind the building, the button that starts it in place of the building's sign, and a panda that
// may have something to say. Quiet, it is an outline that keeps still: something else comes first.

import type { ReactNode } from "react";
import { widthOf } from "./kit.ts";
import { WIDTH } from "./layouts.ts";

export type Stop = {
  label: string; // for the button: "Start"
  hint: string; // smaller, under it: the part
  name: string; // the whole of it, for a screen reader
  onStart: () => void;
  says?: ReactNode; // in the panda's speech bubble
  quiet?: boolean;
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

export function Disc({ building, x, y, quiet }: { building: string; x: number; y: number; quiet?: boolean }) {
  const r = radius(building);
  return (
    <>
      <ellipse cx={x} cy={y + r - 24} rx={r} ry="10" fill="var(--cast)" />
      {quiet ? null : <circle cx={x} cy={y - 19} r={r} className="town-ring" fill="none" stroke="var(--stop)" strokeWidth="4" />}
      <circle cx={x} cy={y - 19} r={r} fill="var(--surface)" stroke={quiet ? "var(--border-hover)" : "var(--stop)"} strokeWidth={quiet ? 2 : 5} />
      {quiet ? null : <circle cx={x} cy={y - 19} r={r + 3.5} fill="none" stroke="var(--on-stop)" strokeWidth="2.5" />}
    </>
  );
}

// Over the disc and its building when either the disc or the button is tapped.
export function DiscFlash({ building, x, y }: { building: string; x: number; y: number }) {
  return <circle cx={x} cy={y - 19} r={radius(building) + 4} fill="var(--drop-clay)" className="tap-flash" />;
}

export function StartButton({ label, hint, name, onStart, quiet, shape }: Stop & { shape: string }) {
  return (
    <button type="button" onClick={onStart} aria-label={name} data-tap="drop" data-shape={shape}
      className={`min-h-12 min-w-29 rounded-full px-3.5 py-1 text-center leading-tight ${quiet ? "border border-border-hover bg-surface text-text [--drop:var(--drop-clay)]" : "border-2 border-[var(--on-stop)] bg-[var(--stop)] text-[var(--on-stop)] shadow-md"}`}>
      <span className="block font-semibold">{label}</span>
      <span className="block text-xs whitespace-nowrap">{hint}</span>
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
