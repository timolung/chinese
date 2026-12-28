// Mode picker: pick what to review, press Start.
// Sections show per-section counts and sort by actionable first (unseen+due).

import { useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { useProgress } from "../data/useProgress.ts";
import {
  buildQueue,
  countAllSections,
  countDue,
  countLearned,
  countStarred,
  predictedAnchor,
  type ReviewMode,
} from "../review/queries.ts";
import { isUnseen } from "../review/sm2.ts";
import { endOfLocalDay } from "../review/time.ts";
import { useSession } from "../review/session.ts";
import { limitFor, useSessionSize } from "../review/sessionSize.ts";
import { SessionSizePicker } from "../review/SessionSizePicker.tsx";
import sectionsJson from "../../data/sections.json";
import { ModeCard } from "../review/ModeCard.tsx";
import { createLesson } from "../lesson/lessons.ts";
import { LessonTile } from "../lesson/LessonTile.tsx";
import { useNextFive } from "../lesson/useNextFive.ts";
import { NEW_BATCH } from "../review/sizeSetting.ts";
import { BackLink } from "../ui/BackLink.tsx";
import { LESSONS_PATH } from "../ui/lessonNavigation.ts";

type SectionsDoc = { sections: string[] };

// HSK 3.0 levels; 7 represents the merged "7+" tier. Vocab currently
// only holds 1–3 but the UI exposes 4–7 so higher-tier practice is
// one dropdown pick away once data lands.
type HskLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;
const HIGHER_HSK_LEVELS: HskLevel[] = [4, 5, 6, 7];

function hskLabel(lvl: HskLevel): string {
  return lvl === 7 ? "HSK 7+" : `HSK ${lvl}`;
}

export function Review() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const start = useSession((s) => s.start);
  const { path: nextFive } = useNextFive();

  const dueCounts = useMemo(
    () => countDue(vocab, progress, endOfLocalDay()),
    [vocab, progress],
  );
  const newCount = useMemo(
    () => vocab.filter((v) => isUnseen(progress[v.id])).length,
    [vocab, progress],
  );
  const anchor = useMemo(
    () => predictedAnchor(vocab, progress),
    [vocab, progress],
  );
  const sections = (sectionsJson as SectionsDoc).sections;
  const sectionCounts = useMemo(
    () => countAllSections(vocab, progress, sections, endOfLocalDay()),
    [vocab, progress, sections],
  );
  const learnedTotal = useMemo(
    () => countLearned(vocab, progress),
    [vocab, progress],
  );
  const starredTotal = useMemo(
    () => countStarred(vocab, progress),
    [vocab, progress],
  );
  const learningTotal = useMemo(
    () =>
      vocab.filter((v) => progress[v.id]?.status === "learning").length,
    [vocab, progress],
  );

  // Shared practice-mode session size (the picker writes this).
  const { size: practiceSize } = useSessionSize();
  const practiceLimitN = limitFor(practiceSize);
  const learnedByHsk = useMemo<Record<HskLevel, number>>(
    () => ({
      1: countLearned(vocab, progress, { hsk_level: 1 }),
      2: countLearned(vocab, progress, { hsk_level: 2 }),
      3: countLearned(vocab, progress, { hsk_level: 3 }),
      4: countLearned(vocab, progress, { hsk_level: 4 }),
      5: countLearned(vocab, progress, { hsk_level: 5 }),
      6: countLearned(vocab, progress, { hsk_level: 6 }),
      7: countLearned(vocab, progress, { hsk_level: 7 }),
    }),
    [vocab, progress],
  );
  const learnedBySection = useMemo(() => {
    const out: Record<string, number> = {};
    for (const s of sections) {
      out[s] = countLearned(vocab, progress, { section: s });
    }
    return out;
  }, [vocab, progress, sections]);
  const sectionsWithLearned = useMemo(
    () => sections.filter((s) => learnedBySection[s] > 0),
    [sections, learnedBySection],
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
    // Due queue respects the "today" semantic; other modes leave the
    // default clock (new Date()) alone.
    const clock = mode.kind === "due" ? endOfLocalDay() : new Date();
    // Practice modes share one session-size setting; SM-2 modes leave
    // buildQueue defaults alone.
    const opts =
      mode.kind === "learned" ||
      mode.kind === "starred-all" ||
      mode.kind === "learning"
        ? { limit: practiceLimitN }
        : {};
    const queue =
      mode.kind === "new" ? nextFive : buildQueue(vocab, progress, mode, clock, opts);
    if (queue.length === 0) return;
    if (mode.kind === "new") createLesson(queue);
    start(queue, mode);
    navigate("/review/session");
  }

  return (
    <div className="space-y-6">
      <div>
        {state?.fromLessons === true ? (
          <BackLink to={LESSONS_PATH} label="Lessons" historyLabel="Back to Lessons" />
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">
            Learn
          </h1>
          <Link
            to={`${LESSONS_PATH}/more`}
            className="inline-flex min-h-11 items-center rounded-sm px-2 text-sm text-text-muted transition-colors hover:text-accent"
          >
            More lessons
          </Link>
        </div>
        <p className="mt-2 text-sm text-text-muted">
          Pick a queue. Scheduling is SM-2.
        </p>
      </div>

      <section className="grid gap-3 sm:grid-cols-2">
        <ModeCard
          title="Due today"
          hint={
            dueCounts.total > 0
              ? `${dueCounts.total} ${dueCounts.total === 1 ? "card" : "cards"} — learning ${dueCounts.byStatus.learning ?? 0}, learned ${dueCounts.byStatus.learned ?? 0}`
              : "Nothing due right now"
          }
          disabled={dueCounts.total === 0}
          highlight={dueCounts.total > 0}
          onClick={() => go({ kind: "due" })}
        />
        <ModeCard
          title={`Learn ${nextFive.length || NEW_BATCH} new`}
          hint={
            anchor
              ? `HSK ${anchor.hskLevel} · ${newCount.toLocaleString()} unseen`
              : "Every word has been seen"
          }
          disabled={nextFive.length === 0}
          onClick={() => go({ kind: "new", limit: NEW_BATCH })}
        />
        <div className="grid sm:col-start-2">
          <LessonTile />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-text-dim">
            Practice
          </h2>
          <SessionSizePicker />
        </div>
        <p className="text-xs text-text-dim">
          Drill without disturbing the SM-2 schedule. Shuffled, capped
          by the session size above. Only <em>Again</em> demotes. New
          starred words start their schedule here.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <ModeCard
            title="Review all learning"
            hint={
              learningTotal > 0
                ? `${learningTotal} learning cards`
                : "No learning cards yet"
            }
            disabled={learningTotal === 0}
            onClick={() => go({ kind: "learning" })}
          />
          <ModeCard
            title="Practice all starred"
            hint={
              starredTotal > 0
                ? `${starredTotal} starred cards`
                : "No starred cards yet"
            }
            disabled={starredTotal === 0}
            onClick={() => go({ kind: "starred-all" })}
          />
          <ModeCard
            title="Review learned words"
            hint={
              learnedTotal > 0
                ? `${learnedTotal.toLocaleString()} learned available`
                : "Nothing learned yet"
            }
            disabled={learnedTotal === 0}
            onClick={() => go({ kind: "learned" })}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {([1, 2, 3] as const).map((lvl) => {
            const n = learnedByHsk[lvl];
            return (
              <button
                key={lvl}
                disabled={n === 0}
                onClick={() =>
                  go({ kind: "learned", scope: { hsk_level: lvl } })
                }
                className="rounded-sm border border-border bg-surface px-3 py-1.5 text-xs text-text transition-colors duration-200 hover:border-accent-border hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
              >
                HSK {lvl}
                <span className="ml-1 text-text-dim">· {n}</span>
              </button>
            );
          })}
          <select
            value=""
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isInteger(n) && n >= 4 && n <= 7) {
                go({ kind: "learned", scope: { hsk_level: n as HskLevel } });
              }
              // Reset so re-picking the same option re-triggers go().
              e.target.value = "";
            }}
            className="rounded-sm border border-border bg-surface px-2 py-1.5 text-xs text-text-muted transition-colors hover:border-accent-border"
          >
            <option value="">HSK 4–7+</option>
            {HIGHER_HSK_LEVELS.map((lvl) => (
              <option
                key={lvl}
                value={String(lvl)}
                disabled={learnedByHsk[lvl] === 0}
              >
                {hskLabel(lvl)} · {learnedByHsk[lvl]}
              </option>
            ))}
          </select>
        </div>
        {sectionsWithLearned.length > 0 ? (
          <details className="rounded-md border border-border bg-surface">
            <summary className="cursor-pointer select-none px-3 py-2 text-xs text-text-muted transition-colors hover:text-accent">
              Review learned by section ({sectionsWithLearned.length})
            </summary>
            <ul className="divide-y divide-border border-t border-border">
              {sectionsWithLearned.map((s) => (
                <li key={s}>
                  <button
                    onClick={() =>
                      go({ kind: "learned", scope: { section: s } })
                    }
                    data-tap="tint"
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm text-text transition-colors hover:bg-surface-raised hover:text-accent"
                  >
                    <span className="truncate">{s}</span>
                    <span className="shrink-0 text-xs text-text-dim">
                      {learnedBySection[s]} learned
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-medium uppercase tracking-wide text-text-dim">
          By section
        </h2>
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {sortedSections.map((s) => {
            const c = sectionCounts[s];
            const actionable = c.due + c.unseen;
            return (
              <li key={s}>
                <button
                  onClick={() => go({ kind: "section", section: s })}
                  disabled={actionable === 0}
                  data-tap="tint"
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-raised disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="truncate text-sm font-medium text-text">
                    {s}
                  </span>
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
        <span className="rounded-sm border border-accent-border bg-accent-bg px-1.5 py-0.5 text-accent-soft">
          {c.due} due
        </span>
      ) : null}
      {c.unseen > 0 ? (
        <span className="rounded-sm bg-surface-raised px-1.5 py-0.5 text-text">
          {c.unseen} new
        </span>
      ) : null}
      {c.learned > 0 && c.due === 0 && c.unseen === 0 ? (
        <span className="rounded-sm bg-surface-raised/60 px-1.5 py-0.5 text-text-dim">
          {c.learned} learned
        </span>
      ) : null}
      <span className="text-text-dim">/ {c.total}</span>
    </span>
  );
}
