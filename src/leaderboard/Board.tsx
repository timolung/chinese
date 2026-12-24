// Rankings with their choices: what to rank by, score or speed, and HSK
// level, remembered under `saveAs`. Loads the list when it appears.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../data/auth.ts";
import { localDateKey } from "../data/streak.ts";
import { Chip } from "../ui/Chip.tsx";
import { useSavedChoice } from "../ui/useSavedChoice.ts";
import { fetchBoard, type Member } from "./api.ts";
import { levelLabel } from "./format.ts";
import { nameKey } from "./name.ts";
import { useUsername } from "./publicProfile.ts";
import { bySpeed, hasLevels, isGame, type Choice, type Measure } from "./rank.ts";
import { Ranking } from "./Ranking.tsx";

const LABELS: Record<Measure, string> = {
  words: "Words",
  streak: "Streak",
  stories: "Stories",
  lessons: "Lessons",
  timed: "Timed",
  lookalikes: "Look-alikes",
};
const LEVELS = [1, 2, 3, 4, 5, 6, 7];

export function Board({ measures, saveAs }: { measures: Measure[]; saveAs: string }) {
  const [members, setMembers] = useState<Member[] | "failed" | null>(null);
  const [tries, setTries] = useState(0);
  const [choice, setChoice] = useSavedChoice<Choice>(
    `leaderboard.${saveAs}.v1`,
    { measure: measures[0], speed: false, level: 0 },
    (c) => measures.includes(c.measure) && (c.level === 0 || LEVELS.includes(c.level)),
  );
  const { measure, speed, level } = choice;
  // Only a name the leaderboard has accepted is surely yours.
  const username = useUsername();
  const myName = username?.joining ? username.was : username?.name;
  const needsName = useAuth()?.profile === "custom"; // the others get on by themselves

  useEffect(() => {
    let current = true;
    setMembers(null);
    fetchBoard().then(
      (list) => current && setMembers(list),
      () => current && setMembers("failed"),
    );
    return () => void (current = false);
  }, [tries]);

  const isViewer = (m: Member) => !!myName && nameKey(m.name) === nameKey(myName);
  const note = () => {
    if (!username && needsName)
      return (
        <>
          <Link to="/profile" className="text-accent underline">
            Join on your Profile page
          </Link>{" "}
          to see where you rank.
        </>
      );
    if (Array.isArray(members) && !members.some(isViewer))
      return "You aren't on the leaderboard at the moment. Your Profile page says why.";
    if (isGame(measure)) {
      const from = level ? ` with HSK ${levelLabel(level)} as the lowest level` : "";
      return bySpeed(choice)
        ? `You have no speed yet. It takes a game played to the end${from}, and at least 10 right.`
        : `You have no score yet${from ? `. Play${from} to get one` : ""}.`;
    }
    return "You have nothing to rank here yet.";
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {measures.map((m) => (
          <Chip
            key={m}
            label={LABELS[m]}
            active={measure === m}
            onClick={() => setChoice({ ...choice, measure: m })}
          />
        ))}
      </div>
      {measure === "timed" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-text-dim">By</span>
          <Chip size="sm" label="Score" active={!speed} onClick={() => setChoice({ ...choice, speed: false })} />
          <Chip size="sm" label="Speed" active={speed} onClick={() => setChoice({ ...choice, speed: true })} />
        </div>
      ) : null}
      {hasLevels(measure) ? (
        <div className="flex flex-wrap items-center gap-1 sm:gap-2">
          <Chip size="sm" label="All" active={level === 0} onClick={() => setChoice({ ...choice, level: 0 })} />
          <span className="text-xs text-text-dim">HSK</span>
          {LEVELS.map((n) => (
            <Chip
              key={n}
              size="sm"
              // A game counts for its lowest level.
              label={levelLabel(n, isGame(measure) || n === 7)}
              active={level === n}
              onClick={() => setChoice({ ...choice, level: n })}
            />
          ))}
        </div>
      ) : null}
      {members === null ? (
        <p className="text-sm text-text-dim">Loading…</p>
      ) : members === "failed" ? (
        <p className="text-sm text-text-muted">
          The leaderboard couldn't be loaded.{" "}
          <button type="button" onClick={() => setTries(tries + 1)} className="text-accent underline">
            Try again
          </button>
        </p>
      ) : (
        <Ranking
          members={members}
          choice={choice}
          isViewer={isViewer}
          today={localDateKey()}
          note={note()}
        />
      )}
    </div>
  );
}
