import type { ReactNode } from "react";
import type { Breakdown } from "../data/types.ts";

type Props = {
  breakdown: Breakdown | null;
  // Opt-in: wrap each component glyph in a caller-supplied node (used
  // for the press-and-hold drill-down). Return `null` to leave the
  // glyph inert and un-styled as a hold target. Signature-additive —
  // existing callers that omit this render exactly as before.
  renderDrillDown?: (glyph: string) => ReactNode | null;
};

export function BreakdownPanel({ breakdown, renderDrillDown }: Props) {
  if (!breakdown) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 text-sm text-neutral-500">
        (breakdown pending)
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-4">
      <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wide text-neutral-500">
        <span>{kindLabel(breakdown.kind)}</span>
      </div>
      {breakdown.components && breakdown.components.length > 0 ? (
        <ul className="space-y-1.5">
          {breakdown.components.map((c, i) => {
            const wrap = renderDrillDown?.(c.glyph) ?? null;
            const glyph = (
              <span className="zh text-2xl">{c.glyph}</span>
            );
            return (
            <li key={i} className="flex items-baseline gap-3">
              {wrap ? wrap : glyph}
              {c.role === "meaning" ? (
                <span className="text-sm text-neutral-300">= {c.gloss}</span>
              ) : (
                <span className="text-sm text-neutral-300">
                  ≈ {c.pinyin}{" "}
                  <span
                    className={
                      "ml-1 rounded px-1.5 py-0.5 text-xs " +
                      matchClass(c.match)
                    }
                  >
                    {c.match}
                  </span>
                </span>
              )}
            </li>
            );
          })}
        </ul>
      ) : null}
      {breakdown.hook ? (
        <p className="mt-3 text-sm text-neutral-100">{breakdown.hook}</p>
      ) : null}
      {breakdown.note ? (
        <p className="mt-2 text-xs text-neutral-500">{breakdown.note}</p>
      ) : null}
    </div>
  );
}

function kindLabel(k: Breakdown["kind"]): string {
  switch (k) {
    case "picto":
      return "pictograph / ideograph";
    case "compound-meaning":
      return "meaning + meaning";
    case "compound-sound":
      return "meaning + sound";
    case "uncertain":
      return "uncertain etymology";
  }
}

function matchClass(m: "exact" | "approx" | "lost"): string {
  switch (m) {
    case "exact":
      return "bg-emerald-900/40 text-emerald-300";
    case "approx":
      return "bg-amber-900/40 text-amber-300";
    case "lost":
      return "bg-neutral-800 text-neutral-400";
  }
}
