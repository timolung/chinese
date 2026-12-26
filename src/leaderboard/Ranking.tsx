// The top 10, plus your own row with its real rank if you are below it. Tap a
// row for all of that member's totals.

import { useState, type ReactNode } from "react";
import type { Member } from "./api.ts";
import { clock } from "./format.ts";
import { MemberStats } from "./MemberStats.tsx";
import { gameStats, isGame, ranking, streakNow, type Choice } from "./rank.ts";

function Value({ member, choice, today }: { member: Member; choice: Choice; today: string }) {
  const { stats } = member;
  const { measure, level } = choice;
  if (measure === "streak") {
    const days = streakNow(member, today);
    return `${days.toLocaleString()} ${days === 1 ? "day" : "days"}`;
  }
  if (measure === "stories" || measure === "lessons") return stats[measure].toLocaleString();
  if (measure === "words")
    return (level ? stats.levels[level] : stats.overall).learned.toLocaleString();
  const [score, ms] = gameStats(member, measure, level);
  return (
    <>
      {score.toLocaleString()}{" "}
      {ms > 0 ? <span className="text-xs opacity-(--faded)">in {clock(ms)}</span> : null}
    </>
  );
}

export function Ranking({
  members,
  choice,
  isViewer,
  today,
  note, // shown when the viewer isn't ranked
}: {
  members: Member[];
  choice: Choice;
  isViewer: (m: Member) => boolean;
  today: string;
  note: ReactNode;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const { rows, mine } = ranking(members, choice, isViewer, today);
  return (
    <div className="space-y-2">
      {rows.length > 0 ? (
        <ol className="overflow-hidden rounded-lg border border-border bg-surface">
          {rows.map((row, i) => {
            const { member, rank } = row;
            const { name } = member;
            const you = row === mine;
            // Below the top 10, with others in between.
            const apart = i === 10 && rank > 11;
            return (
              <li key={name} className={i > 0 ? "border-t border-border" : ""}>
                {apart ? (
                  <div aria-hidden="true" className="border-b border-border text-center text-xs leading-5 text-text-dim">
                    ⋯
                  </div>
                ) : null}
                <button
                  type="button"
                  data-tap="tint"
                  aria-expanded={open === name}
                  onClick={() => setOpen(open === name ? null : name)}
                  className={
                    "flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors " +
                    (you ? "bg-accent-bg text-accent-fg" : "text-text hover:bg-surface-raised")
                  }
                >
                  <span className="w-10 shrink-0 text-right tabular-nums opacity-(--faded)">
                    {rank.toLocaleString()}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {name} {you ? <span className="text-xs opacity-(--faded)">you</span> : null}
                  </span>
                  <span className={`shrink-0 tabular-nums ${isGame(choice.measure) ? "font-medium" : ""}`}>
                    <Value member={member} choice={choice} today={today} />
                  </span>
                </button>
                {open === name ? <MemberStats member={member} today={today} /> : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="rounded-lg border border-dashed border-border bg-surface p-4 text-sm text-text-muted">
          Nobody is ranked here yet.
        </p>
      )}
      {!mine && note ? <p className="text-sm text-text-muted">{note}</p> : null}
    </div>
  );
}
