// Everything a member shows, under their row.

import type { Member } from "./api.ts";
import { clock, levelLabel, seconds } from "./format.ts";
import type { GameStats, LevelStats } from "./publicProfile.ts";
import { streakNow } from "./rank.ts";

function Game({ game: [score, ms, avg] }: { game: GameStats }) {
  const times = [ms > 0 ? clock(ms) : "", avg > 0 ? `${seconds(avg)} avg` : ""].filter(Boolean);
  return (
    <td className="py-1.5 pl-2 text-right align-top tabular-nums">
      {score ? score.toLocaleString() : "—"}
      {times.length > 0 ? (
        <span className="block text-[11px] text-text-dim">{times.join(" · ")}</span>
      ) : null}
    </td>
  );
}

function Row({ label, stats }: { label: string; stats: LevelStats }) {
  return (
    <tr className="border-t border-border">
      <th scope="row" className="py-1.5 text-left align-top font-normal text-text-muted">
        {label}
      </th>
      <td className="py-1.5 pl-2 text-right align-top tabular-nums">
        {stats.learned ? stats.learned.toLocaleString() : "—"}
      </td>
      <Game game={stats.timed} />
      <Game game={stats.lookalikes} />
    </tr>
  );
}

export function MemberStats({ member, today }: { member: Member; today: string }) {
  const { stats, updated_at } = member;
  const totals = [
    ["Streak", streakNow(member, today)],
    ["Longest", stats.longest],
    ["Sentences", stats.sentences],
    ["Stories", stats.stories],
    ["Lessons", stats.lessons],
    ["Perfect", stats.perfect],
    ["Great", stats.great],
  ] as const;
  return (
    <div className="space-y-3 border-t border-border bg-bg/40 px-3 py-3 text-sm text-text">
      <dl className="grid grid-cols-4 gap-x-2 gap-y-2">
        {totals.map(([label, n]) => (
          <div key={label}>
            <dt className="text-[11px] text-text-dim">{label}</dt>
            <dd className="tabular-nums">{n.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
      <table className="w-full">
        <thead className="text-[11px] text-text-dim">
          <tr>
            <th className="text-left font-normal">
              <span className="sr-only">Level</span>
            </th>
            <th className="pb-1 pl-2 text-right font-normal">Words</th>
            <th className="pb-1 pl-2 text-right font-normal">Timed</th>
            <th className="pb-1 pl-2 text-right font-normal">Look-alikes</th>
          </tr>
        </thead>
        <tbody>
          <Row label="Overall" stats={stats.overall} />
          {Object.entries(stats.levels).map(([level, s]) => (
            <Row key={level} label={`HSK ${levelLabel(Number(level))}`} stats={s} />
          ))}
        </tbody>
      </table>
      <p className="text-xs text-text-dim">
        Updated{" "}
        {new Date(updated_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
      </p>
    </div>
  );
}
