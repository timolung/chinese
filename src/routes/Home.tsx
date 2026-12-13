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
        <h1 className="text-3xl font-semibold tracking-tight">HSK 1–3</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Personal flashcard set. {stats.total.toLocaleString()} words.
        </p>
      </div>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatBox to="/words/learned" label="Learned" value={stats.learned} tone="emerald" />
        <StatBox to="/words/learning" label="Learning" value={stats.learning} tone="amber" />
        <StatBox to="/words/unseen" label="Unseen" value={stats.unseen} tone="neutral" />
        <StatBox to="/words/starred" label="Starred" value={stats.starred} tone="sky" />
      </section>

      {due.total > 0 ? (
        <button
          onClick={startDue}
          className="w-full rounded-lg bg-emerald-600 px-5 py-4 text-left text-neutral-50 hover:bg-emerald-500"
        >
          <div className="text-lg font-semibold">
            Resume review · {due.total} due
          </div>
          <div className="mt-0.5 text-xs text-emerald-100/80">
            {due.byStatus.learning ?? 0} learning · {due.byStatus.learned ?? 0}{" "}
            learned
          </div>
        </button>
      ) : (
        <button
          onClick={startLearnNew}
          disabled={anchor === null}
          className="w-full rounded-lg bg-neutral-100 px-5 py-4 text-left text-neutral-900 hover:bg-neutral-200 disabled:opacity-40"
        >
          <div className="text-lg font-semibold">
            {anchor
              ? `Learn 10 new · ${anchor.section ?? "mixed"}`
              : "Nothing new — all learned"}
          </div>
          <div className="mt-0.5 text-xs text-neutral-700">
            {anchor
              ? anchor.section
                ? `HSK ${anchor.hskLevel} · ${anchor.sectionUnseen} unseen in section`
                : `HSK ${anchor.hskLevel} · ${stats.unseen.toLocaleString()} total unseen`
              : "Everything is learned"}
          </div>
        </button>
      )}

      <section className="grid gap-2 sm:grid-cols-2">
        <Link
          to="/review"
          className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 transition hover:border-neutral-700"
        >
          <div className="font-medium">All review modes</div>
          <div className="mt-0.5 text-sm text-neutral-400">
            Starred, by section, etc.
          </div>
        </Link>
        <Link
          to="/library"
          className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 transition hover:border-neutral-700"
        >
          <div className="font-medium">Library</div>
          <div className="mt-0.5 text-sm text-neutral-400">
            Browse, filter, batch-mark known
          </div>
        </Link>
        <Link
          to="/video"
          className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 transition hover:border-neutral-700"
        >
          <div className="font-medium">Saved</div>
          <div className="mt-0.5 text-sm text-neutral-400">
            Videos you starred from Feed
          </div>
        </Link>
        <Link
          to="/feed"
          className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 transition hover:border-neutral-700"
        >
          <div className="font-medium">Feed</div>
          <div className="mt-0.5 text-sm text-neutral-400">
            Fresh Chinese shorts, auto-curated daily
          </div>
        </Link>
        <Link
          to="/stories"
          className="rounded-lg border border-neutral-800 bg-neutral-900 p-4 transition hover:border-neutral-700"
        >
          <div className="font-medium">Stories</div>
          <div className="mt-0.5 text-sm text-neutral-400">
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
    emerald: "bg-emerald-950/60 border-emerald-900/70 text-emerald-200 hover:border-emerald-700",
    amber: "bg-amber-950/60 border-amber-900/70 text-amber-200 hover:border-amber-700",
    sky: "bg-sky-950/60 border-sky-900/70 text-sky-200 hover:border-sky-700",
    neutral: "bg-neutral-900 border-neutral-800 text-neutral-200 hover:border-neutral-700",
  }[tone];
  return (
    <Link
      to={to}
      className={`block rounded-lg border px-3 py-2 transition ${toneCls}`}
    >
      <div className="text-xs uppercase tracking-wide opacity-70">{label}</div>
      <div className="text-2xl font-semibold">{value.toLocaleString()}</div>
    </Link>
  );
}
