// Mode picker: pick what to review, press Start.
// Sections show per-section counts and sort by actionable first (unseen+due).

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { useProgress } from "../data/useProgress.ts";
import {
  buildQueue,
  countAllSections,
  countDue,
  type ReviewMode,
} from "../review/queries.ts";
import { isDue, isUnseen } from "../review/sm2.ts";
import { useSession } from "../review/session.ts";
import sectionsJson from "../../data/sections.json";

type SectionsDoc = { sections: string[] };

export function Review() {
  const navigate = useNavigate();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const start = useSession((s) => s.start);

  const dueCounts = useMemo(() => countDue(vocab, progress), [vocab, progress]);
  const starredDueCount = useMemo(
    () =>
      vocab.filter((v) => {
        const p = progress[v.id];
        if (!p?.starred) return false;
        return isDue(p);
      }).length,
    [vocab, progress],
  );
  const newCount = useMemo(
    () => vocab.filter((v) => isUnseen(progress[v.id])).length,
    [vocab, progress],
  );
  const sections = (sectionsJson as SectionsDoc).sections;
  const sectionCounts = useMemo(
    () => countAllSections(vocab, progress, sections),
    [vocab, progress, sections],
  );

  // Sort: sections with actionable cards (due + unseen) first, then
  // by total size, so an all-learned section drops to the bottom.
  const sortedSections = useMemo(
    () =>
      [...sections].sort((a, b) => {
        const A = sectionCounts[a];
        const B = sectionCounts[b];
        const actA = A.due + A.unseen;
        const actB = B.due + B.unseen;
        if (actB !== actA) return actB - actA;
        return B.total - A.total;
      }),
    [sections, sectionCounts],
  );

  function go(mode: ReviewMode) {
    const queue = buildQueue(vocab, progress, mode);
    if (queue.length === 0) return;
    start(queue, mode);
    navigate("/review/session");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Review</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Pick a queue. Scheduling is SM-2.
        </p>
      </div>

      <section className="grid gap-3 sm:grid-cols-2">
        <ModeCard
          title="Due today"
          hint={
            dueCounts.total > 0
              ? `${dueCounts.total} cards — learning ${dueCounts.byStatus.learning ?? 0}, learned ${dueCounts.byStatus.learned ?? 0}`
              : "Nothing due right now"
          }
          disabled={dueCounts.total === 0}
          onClick={() => go({ kind: "due" })}
        />
        <ModeCard
          title="Learn 10 new"
          hint={
            newCount > 0
              ? `${newCount.toLocaleString()} unseen available`
              : "Every word has been seen"
          }
          disabled={newCount === 0}
          onClick={() => go({ kind: "new", limit: 10 })}
        />
        <ModeCard
          title="Starred (due)"
          hint={
            starredDueCount > 0
              ? `${starredDueCount} starred cards due`
              : "No starred cards due"
          }
          disabled={starredDueCount === 0}
          onClick={() => go({ kind: "starred" })}
        />
      </section>

      <section>
        <h2 className="mb-2 text-sm font-medium uppercase tracking-wide text-neutral-500">
          By section
        </h2>
        <ul className="divide-y divide-neutral-900 overflow-hidden rounded-lg border border-neutral-800">
          {sortedSections.map((s) => {
            const c = sectionCounts[s];
            const actionable = c.due + c.unseen;
            return (
              <li key={s}>
                <button
                  onClick={() => go({ kind: "section", section: s })}
                  disabled={actionable === 0}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="truncate text-sm font-medium">{s}</span>
                  <SectionCountsLine c={c} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function ModeCard({
  title,
  hint,
  disabled,
  onClick,
}: {
  title: string;
  hint: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="rounded-lg border border-neutral-800 bg-neutral-900 p-5 text-left transition hover:border-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
    >
      <div className="text-lg font-medium">{title}</div>
      <div className="mt-1 text-sm text-neutral-400">{hint}</div>
    </button>
  );
}

function SectionCountsLine({
  c,
}: {
  c: {
    due: number;
    unseen: number;
    learning: number;
    learned: number;
    total: number;
  };
}) {
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs">
      {c.due > 0 ? (
        <span className="rounded bg-emerald-900/50 px-1.5 py-0.5 text-emerald-200">
          {c.due} due
        </span>
      ) : null}
      {c.unseen > 0 ? (
        <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-neutral-300">
          {c.unseen} new
        </span>
      ) : null}
      {c.learned > 0 && c.due === 0 && c.unseen === 0 ? (
        <span className="rounded bg-neutral-800/50 px-1.5 py-0.5 text-neutral-500">
          {c.learned} learned
        </span>
      ) : null}
      <span className="text-neutral-500">/ {c.total}</span>
    </span>
  );
}
