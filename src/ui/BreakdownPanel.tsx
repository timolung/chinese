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
      <div className="rounded-md border border-border bg-surface-raised p-4 text-sm text-text-dim">
        (breakdown pending)
      </div>
    );
  }
  return (
    <div className="rounded-md border border-border bg-surface-raised p-4">
      <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wide text-text-dim">
        <span>{kindLabel(breakdown.kind)}</span>
      </div>
      {breakdown.components && breakdown.components.length > 0 ? (
        <ul className="space-y-1.5">
          {breakdown.components.map((c, i) => {
            const wrap = renderDrillDown?.(c.glyph) ?? null;
            const glyph = (
              <span className="zh text-2xl text-text">{c.glyph}</span>
            );
            return (
              <li key={i} className="flex items-baseline gap-3">
                {wrap ? wrap : glyph}
                {c.role === "meaning" ? (
                  <span className="text-sm text-text-muted">= {c.gloss}</span>
                ) : (
                  <span className="text-sm text-text-muted">
                    ≈ {c.pinyin}{" "}
                    <span
                      className={
                        "ml-1 rounded-sm px-1.5 py-0.5 text-xs " +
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
        <p className="mt-3 text-sm text-text">{breakdown.hook}</p>
      ) : null}
      {breakdown.note ? (
        <p className="mt-2 text-xs text-text-dim">{breakdown.note}</p>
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
      return "bg-accent-bg text-sage-200";
    case "approx":
      return "bg-[var(--highlight)]/20 text-[var(--highlight)]";
    case "lost":
      return "bg-surface-raised text-text-dim";
  }
}
