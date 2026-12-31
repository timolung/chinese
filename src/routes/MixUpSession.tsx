// Your mix-ups: each pair due today once. No clock and no lives; every answer is
// saved as it is given.

import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { recordActivity } from "../data/activity.ts";
import { flushProgressNow } from "../data/useProgress.ts";
import { newStreak } from "../feedback/answerSound.ts";
import { MixUpStep } from "../mix-ups/MixUpStep.tsx";
import { DAYS, pairId } from "../mix-ups/pairs.ts";
import { answerMixUp, useMixUps } from "../mix-ups/store.ts";
import { ExitPanda } from "../panda/ExitPanda.tsx";
import { useBuildCtx } from "../sentence-practice/useBuildCtx.ts";
import { BackLink } from "../ui/BackLink.tsx";
import { BottomBar, PRIMARY_BUTTON } from "../ui/BottomBar.tsx";

const ROUND = 20;

export function MixUpSession() {
  const navigate = useNavigate();
  const ctx = useBuildCtx();
  const { due } = useMixUps();
  const [round] = useState(() => due.slice(0, ROUND));
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const over = index >= round.length;
  useEffect(newStreak, []);
  useEffect(() => {
    if (over) void flushProgressNow();
  }, [over]);

  if (round.length === 0) return <Navigate to="/review/games" replace />;
  if (!ctx) return <p className="text-sm text-text-dim">Loading sentences…</p>;

  if (over) {
    const done = round.filter((p, i) => results[i] && p.n + 1 === DAYS).length;
    const left = round.length - done;
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
            {results.filter(Boolean).length} of {round.length} right
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            {done ? `${done} ${done === 1 ? "pair is" : "pairs are"} done. ` : ""}
            {left ? `${left} ${left === 1 ? "comes" : "come"} back on another day.` : ""}
          </p>
        </div>
        <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
          {round.map((p, i) => (
            <li key={pairId(p)} className="flex items-center justify-between px-4 py-3">
              <span className="zh text-2xl">
                {p.a} <span className="text-text-dim">{p.b}</span>
              </span>
              <span className={`text-sm ${results[i] ? "text-accent" : "text-[var(--warn)]"}`}>
                {!results[i] ? "Missed" : p.n + 1 === DAYS ? "Done" : `${p.n + 1} of ${DAYS} days`}
              </span>
            </li>
          ))}
        </ul>
        <BottomBar>
          <button type="button" onClick={() => navigate("/review/games")} className={PRIMARY_BUTTON}>
            Done
          </button>
        </BottomBar>
      </div>
    );
  }

  const pair = round[index];
  return (
    <MixUpStep
      key={index}
      pair={pair}
      ctx={ctx}
      header={
        <div className="flex items-center justify-between">
          <ExitPanda><BackLink to="/review/games" label="Games" /></ExitPanda>
          <span className="text-sm tabular-nums text-text-muted">
            {index + 1} / {round.length}
          </span>
        </div>
      }
      onAnswer={(right) => {
        recordActivity("drill");
        answerMixUp(pair, right);
        setResults([...results, right]);
      }}
      onNext={() => setIndex(index + 1)}
    />
  );
}
