import { useMemo } from "react";
import type { Cue, CaptionToken } from "./types.ts";
import { useProgress } from "../data/useProgress.ts";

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
      <div className="flex min-h-[4.5rem] items-center justify-center rounded-lg border border-neutral-800 bg-neutral-950 p-4 text-neutral-600">
        &nbsp;
      </div>
    );
  }

  return (
    <div
      className="flex min-h-[4.5rem] flex-wrap items-center justify-center gap-1 rounded-lg border border-neutral-800 bg-neutral-950 p-4 text-3xl leading-tight sm:text-4xl"
      style={{
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
      }}
    >
      {cue.tokens.map((tok, ti) => {
        const known =
          tok.vocab_id && progress[tok.vocab_id]?.status === "learned";
        const isActive = activeToken === tok;
        return (
          <button
            key={ti}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onTokenTap(tok);
            }}
            onContextMenu={(e) => e.preventDefault()}
            className={
              "zh rounded px-1 py-0.5 transition " +
              (isActive
                ? "bg-amber-900/50 text-amber-100"
                : known
                  ? "text-neutral-100 opacity-40"
                  : "text-neutral-100")
            }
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
