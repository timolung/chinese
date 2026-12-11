// Mode picker: pick what to review, press Start.

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { useProgress } from "../data/useProgress.ts";
import { buildQueue, countDue, type ReviewMode } from "../review/queries.ts";
import { useSession } from "../review/session.ts";
import sectionsJson from "../../data/sections.json";

type SectionsDoc = { sections: string[] };

export function Review() {
  const navigate = useNavigate();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const start = useSession((s) => s.start);

  const dueCounts = useMemo(
    () => countDue(vocab, progress),
    [vocab, progress],
  );
  const starredDueCount = useMemo(
    () =>
      vocab.filter((v) => {
        const p = progress[v.id];
        if (!p?.starred) return false;
        return new Date(p.due).getTime() <= Date.now();
      }).length,
    [vocab, progress],
  );
  const newCount = useMemo(
    () => vocab.filter((v) => !progress[v.id]).length,
    [vocab, progress],
  );
  const sections = (sectionsJson as SectionsDoc).sections;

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
          Pick a queue. Progress is spaced-repetition (SM-2).
        </p>
      </div>

      <section className="grid gap-3 sm:grid-cols-2">
        <ModeCard
          title="Due today"
          hint={
            dueCounts.total > 0
              ? `${dueCounts.total} cards — new ${dueCounts.byStatus.new ?? 0}, learning ${dueCounts.byStatus.learning ?? 0}, learned ${dueCounts.byStatus.learned ?? 0}`
              : "Nothing due right now"
          }
          disabled={dueCounts.total === 0}
          onClick={() => go({ kind: "due" })}
        />
        <ModeCard
          title="Learn 10 new"
          hint={
            newCount > 0
              ? `${newCount} unseen words available`
              : "Every word has been seen"
          }
          disabled={newCount === 0}
          onClick={() => go({ kind: "new", limit: 10 })}
        />
        <ModeCard
          title="Starred"
          hint={
            starredDueCount > 0
              ? `${starredDueCount} starred cards due`
              : "No starred cards due"
          }
          disabled={starredDueCount === 0}
          onClick={() => go({ kind: "starred" })}
        />
        <ModeCard
          title="By section"
          hint="Pick a theme below"
          disabled={true}
          onClick={() => {}}
        />
      </section>

      <section>
        <h2 className="mb-2 text-sm font-medium uppercase tracking-wide text-neutral-500">
          Sections
        </h2>
        <div className="flex flex-wrap gap-2">
          {sections.map((s) => (
            <button
              key={s}
              onClick={() => go({ kind: "section", section: s })}
              className="rounded-full border border-neutral-800 bg-neutral-900 px-3 py-1 text-sm text-neutral-200 hover:border-neutral-700"
            >
              {s}
            </button>
          ))}
        </div>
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
