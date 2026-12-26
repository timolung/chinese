// Profile totals, a row each: streaks, words, reading, lessons, game records.

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { seconds, type GameName, type GameRecord } from "../games/scores.ts";
import { AwardTiles } from "./AwardTiles.tsx";
import { StreakIcon } from "./icons.tsx";

export type ProgressTotals = {
  learned: number;
  learning: number;
  starred: number;
  sentences: number;
  lessons: number;
  perfect: number;
  great: number;
  stories: number;
};

const TONE = {
  emerald: "bg-accent-bg/60 border-accent-border text-sage-200",
  amber: "bg-[#3a2f1f]/50 border-[#5a4a2f] text-[#e0c488]",
  sky: "bg-[#1f2a3a]/60 border-[#2f3f5a] text-[#9cb3d0]",
  neutral: "bg-surface border-border text-text",
};

function Tile({
  label,
  value,
  tone = "neutral",
  icon,
  to,
  onClick,
}: {
  label: string;
  value: number | string;
  tone?: keyof typeof TONE;
  icon?: ReactNode;
  // Links to the word list, like the Home page stat tiles.
  to?: string;
  onClick?: () => void;
}) {
  const body = (
    <>
      <div className="text-xs uppercase tracking-wide opacity-70">{label}</div>
      <div className="flex items-center gap-1.5 font-display text-2xl font-medium">
        {value.toLocaleString()}
        {icon}
      </div>
    </>
  );
  const cls = `block rounded-lg border px-3 py-2 ${TONE[tone]}`;
  if (!to) return <div className={cls}>{body}</div>;
  return (
    <Link
      to={to}
      onClick={onClick}
      data-tap="drop"
      data-sound="open"
      className={`${cls} transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0`}
    >
      {body}
    </Link>
  );
}

// Best score, with the best average time beside it. A dash until played.
function RecordTile({ label, record: { score, avg } }: { label: string; record: GameRecord }) {
  return (
    <Tile
      label={label}
      value={score || "—"}
      icon={avg > 0 ? <span className="font-sans text-sm text-text-muted">{seconds(avg)} avg</span> : null}
      to="/review/games"
    />
  );
}

export function ProgressStats({
  totals,
  records,
  current,
  longest,
  onOpenStories,
}: {
  totals: ProgressTotals;
  records: Record<GameName, GameRecord>;
  current: number;
  longest: number;
  onOpenStories: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <Tile label="Current streak" value={current} icon={current > 0 ? <StreakIcon days={current} /> : null} />
        <Tile label="Longest streak" value={longest} icon={longest > 0 ? <StreakIcon days={longest} /> : null} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Tile label="Learned" value={totals.learned} tone="emerald" to="/words/learned?from=profile" />
        <Tile label="Learning" value={totals.learning} tone="amber" to="/words/learning?from=profile" />
        <Tile label="Starred" value={totals.starred} tone="sky" to="/words/starred?from=profile" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Tile label="Sentences" value={totals.sentences} to="/review/sentences" />
        <Tile label="Stories" value={totals.stories} to="/stories" onClick={onOpenStories} />
      </div>
      <AwardTiles counts={totals}>
        <Tile label="Lessons" value={totals.lessons} to="/review/lessons" />
      </AwardTiles>
      <div className="grid grid-cols-2 gap-2">
        <RecordTile label="Timed record" record={records.timed} />
        <RecordTile label="Look-alikes record" record={records.lookalikes} />
      </div>
    </div>
  );
}
