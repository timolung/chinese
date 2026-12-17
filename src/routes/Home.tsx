// Home dashboard: progress stats + primary action (resume review if
// anything is due, otherwise learn new).

import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { useProgress } from "../data/useProgress.ts";
import { buildQueue, countDue, predictedAnchor } from "../review/queries.ts";
import { endOfLocalDay } from "../review/time.ts";
import { useSession } from "../review/session.ts";

export function Home() {
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const navigate = useNavigate();
  const start = useSession((s) => s.start);

  const stats = useMemo(() => {
    let learned = 0;
    let learning = 0;
    let starred = 0;
    for (const v of vocab) {
      const p = progress[v.id];
      if (!p) continue;
      if (p.status === "learned") learned++;
      if (p.status === "learning") learning++;
      if (p.starred) starred++;
    }
    return {
      total: vocab.length,
      learned,
      learning,
      unseen: vocab.length - learned - learning,
      starred,
    };
  }, [vocab, progress]);

  const due = useMemo(
    () => countDue(vocab, progress, endOfLocalDay()),
    [vocab, progress],
  );
  const anchor = useMemo(
    () => predictedAnchor(vocab, progress),
    [vocab, progress],
  );

  function startDue() {
    const queue = buildQueue(vocab, progress, { kind: "due" }, endOfLocalDay());
    if (queue.length === 0) return;
    start(queue, { kind: "due" });
    navigate("/review/session");
  }
  function startLearnNew() {
    const queue = buildQueue(vocab, progress, { kind: "new", limit: 10 });
    if (queue.length === 0) return;
    start(queue, { kind: "new", limit: 10 });
    navigate("/review/session");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">
          HSK 1–3
        </h1>
        <p className="mt-2 text-sm text-text-muted sm:text-base">
          Personal flashcard set. {stats.total.toLocaleString()} words.
        </p>
      </div>

      {due.total > 0 ? (
        <button
          onClick={startDue}
          className="w-full rounded-lg border border-accent-border bg-accent-bg px-5 py-4 text-left text-accent-fg transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:translate-y-0 active:scale-[0.99]"
        >
          <div className="font-display text-lg font-medium">
            Resume review · {due.total} due
          </div>
          <div className="mt-1 text-xs text-sage-200">
            {due.byStatus.learning ?? 0} learning · {due.byStatus.learned ?? 0}{" "}
            learned
          </div>
        </button>
      ) : (
        <button
          onClick={startLearnNew}
          disabled={anchor === null}
          className="w-full rounded-lg border border-border bg-surface px-5 py-4 text-left text-text transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent-border hover:shadow-md active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 disabled:hover:border-border disabled:hover:shadow-none"
        >
          <div className="font-display text-lg font-medium">
            {anchor
              ? `Learn 10 new · ${anchor.section ?? "mixed"}`
              : "Nothing new — all learned"}
          </div>
          <div className="mt-1 text-xs text-text-muted">
            {anchor
              ? anchor.section
                ? `HSK ${anchor.hskLevel} · ${anchor.sectionUnseen} unseen in section`
                : `HSK ${anchor.hskLevel} · ${stats.unseen.toLocaleString()} total unseen`
              : "Everything is learned"}
          </div>
        </button>
      )}

      <Link
        to="/review"
        className="group block w-full rounded-lg border border-border bg-surface px-5 py-4 transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent-border hover:shadow-md active:translate-y-0 active:scale-[0.99]"
      >
        <div className="font-display text-lg font-medium transition-colors group-hover:text-accent">
          All review modes
        </div>
        <div className="mt-1 text-xs text-text-muted">
          Starred, by section, practice learned, etc.
        </div>
      </Link>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatBox to="/words/learned" label="Learned" value={stats.learned} tone="emerald" />
        <StatBox to="/words/learning" label="Learning" value={stats.learning} tone="amber" />
        <StatBox to="/words/unseen" label="Unseen" value={stats.unseen} tone="neutral" />
        <StatBox to="/words/starred" label="Starred" value={stats.starred} tone="sky" />
      </section>

      <section className="grid gap-2 sm:grid-cols-2">
        <Link
          to="/library"
          className="group block rounded-lg border border-border bg-surface p-4 transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent-border hover:shadow-md active:translate-y-0 active:scale-[0.99]"
        >
          <div className="font-display text-base font-medium transition-colors group-hover:text-accent">
            Library
          </div>
          <div className="mt-0.5 text-sm text-text-muted">
            Browse, filter, batch-mark known
          </div>
        </Link>
        <Link
          to="/video"
          className="group block rounded-lg border border-border bg-surface p-4 transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent-border hover:shadow-md active:translate-y-0 active:scale-[0.99]"
        >
          <div className="font-display text-base font-medium transition-colors group-hover:text-accent">
            Saved
          </div>
          <div className="mt-0.5 text-sm text-text-muted">
            Videos you starred from Feed
          </div>
        </Link>
        <Link
          to="/feed"
          className="group block rounded-lg border border-border bg-surface p-4 transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent-border hover:shadow-md active:translate-y-0 active:scale-[0.99]"
        >
          <div className="font-display text-base font-medium transition-colors group-hover:text-accent">
            Feed
          </div>
          <div className="mt-0.5 text-sm text-text-muted">
            Fresh Chinese shorts, auto-curated daily
          </div>
        </Link>
        <Link
          to="/stories"
          className="group block rounded-lg border border-border bg-surface p-4 transition duration-200 ease-out hover:-translate-y-0.5 hover:border-accent-border hover:shadow-md active:translate-y-0 active:scale-[0.99]"
        >
          <div className="font-display text-base font-medium transition-colors group-hover:text-accent">
            Stories
          </div>
          <div className="mt-0.5 text-sm text-text-muted">
            Graded classical readers, HSK 1–3
          </div>
        </Link>
      </section>
    </div>
  );
}

function StatBox({
  to,
  label,
  value,
  tone,
}: {
  to: string;
  label: string;
  value: number;
  tone: "emerald" | "amber" | "sky" | "neutral";
}) {
  const toneCls = {
    emerald:
      "bg-accent-bg/60 border-accent-border text-sage-200 hover:border-accent",
    amber:
      "bg-[#3a2f1f]/50 border-[#5a4a2f] text-[#e0c488] hover:border-[#8a7347]",
    sky: "bg-[#1f2a3a]/60 border-[#2f3f5a] text-[#9cb3d0] hover:border-[#4f6080]",
    neutral:
      "bg-surface border-border text-text hover:border-accent-border",
  }[tone];
  return (
    <Link
      to={to}
      className={`block rounded-lg border px-3 py-2 transition duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.99] ${toneCls}`}
    >
      <div className="text-xs uppercase tracking-wide opacity-70">{label}</div>
      <div className="font-display text-2xl font-medium">
        {value.toLocaleString()}
      </div>
    </Link>
  );
}
