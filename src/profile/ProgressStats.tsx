// Profile totals, a row each: streaks, words, reading, lessons, game records.

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { seconds, type GameName, type GameRecord } from "../games/scores.ts";
import { LESSONS_PATH, lessonsNow } from "../ui/lessonNavigation.ts";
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
  learned: "bg-accent-bg/60 border-accent-border text-accent-soft",
  learning: "bg-highlight-bg border-highlight-border text-highlight",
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
      <div className="text-xs uppercase tracking-wide opacity-(--faded)">{label}</div>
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
      state={to === LESSONS_PATH ? lessonsNow : undefined}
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
      <p className="text-xs text-text-muted">Tap to navigate</p>
      <div className="grid grid-cols-2 gap-2">
        <Tile label="Current streak" value={current} icon={current > 0 ? <StreakIcon days={current} /> : null} to={LESSONS_PATH} />
        <Tile label="Longest streak" value={longest} icon={longest > 0 ? <StreakIcon days={longest} /> : null} to={LESSONS_PATH} />
      </div>
      <AwardTiles counts={totals}>
        <Tile label="Lessons" value={totals.lessons} to={LESSONS_PATH} />
      </AwardTiles>
      <div className="grid grid-cols-3 gap-2">
        <Tile label="Learned" value={totals.learned} tone="learned" to="/words/learned?from=profile" />
        <Tile label="Learning" value={totals.learning} tone="learning" to="/words/learning?from=profile" />
        <Tile label="Starred" value={totals.starred} icon={<span className="text-lg text-mark">★</span>} to="/words/starred?from=profile" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Tile label="Sentences" value={totals.sentences} to="/review/sentences" />
        <Tile label="Stories" value={totals.stories} to="/stories" onClick={onOpenStories} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <RecordTile label="Timed record" record={records.timed} />
        <RecordTile label="Look-alikes record" record={records.lookalikes} />
        <RecordTile label="Select all record" record={records.selectAll} />
      </div>
    </div>
  );
}
