import { useMemo } from "react";
import type { Cue, CaptionToken } from "./types.ts";
import { useProgress } from "../data/useProgress.ts";
import { tokenClass, tokenStateFrom } from "../ui/tokenStyles.ts";

type Props = {
  cues: Cue[];
  currentTime: number;
  activeToken: CaptionToken | null;
  onTokenTap: (token: CaptionToken) => void;
};

export function CurrentCueStrip({
  cues,
  currentTime,
  activeToken,
  onTokenTap,
}: Props) {
  const { data: progress } = useProgress();

  // Show the most-recently-started cue whose t_start has been passed.
  // This keeps the last line of dialogue visible through silent gaps
  // between cues, rather than blanking out and reappearing.
  const cue = useMemo(() => {
    let found = null;
    for (const c of cues) {
      if (c.t_start <= currentTime) found = c;
      else break;
    }
    return found;
  }, [cues, currentTime]);

  if (!cue) {
    return (
      <div className="flex min-h-[4.5rem] items-center justify-center rounded-lg border border-border bg-surface p-4 text-text-dim">
        &nbsp;
      </div>
    );
  }

  return (
    <div
      className="flex min-h-[4.5rem] flex-wrap items-center justify-center gap-1 rounded-lg border border-border bg-surface p-4 text-3xl leading-tight sm:text-4xl"
      style={{
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
      }}
    >
      {cue.tokens.map((tok, ti) => {
        const state = tokenStateFrom(tok, progress, activeToken === tok);
        return (
          <button
            key={ti}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onTokenTap(tok);
            }}
            onContextMenu={(e) => e.preventDefault()}
            data-tap="tint"
            className={`zh ${tokenClass(state)}`}
            style={{
              userSelect: "none",
              WebkitUserSelect: "none",
              WebkitTouchCallout: "none",
              WebkitTapHighlightColor: "transparent",
              touchAction: "manipulation",
            }}
          >
            {tok.text}
          </button>
        );
      })}
    </div>
  );
}
