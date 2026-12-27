// The Lessons tab: towns where every lesson is a building with its words on a sign. Opens
// at the lesson to do now, with finished ones above and those to come below.

import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useNavigationType } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab, vocabById } from "../data/useVocab.ts";
import { exercisesDone, partNumber, PARTS } from "../lesson/engine.ts";
import { lessonIdFor } from "../lesson/lessonRows.ts";
import { useLessons } from "../lesson/lessons.ts";
import { inProgress, useLessonRuns } from "../lesson/runStore.ts";
import { LESSON_PATH, useStartLesson } from "../lesson/useStartLesson.ts";
import { missLabel } from "../lesson/WordResults.tsx";
import { DueFirst } from "../review/DueFirst.tsx";
import { AwardPanda } from "../panda/AwardPanda.tsx";
import { kindAt, PER_TOWN } from "../town/route.ts";
import { depthOf, Town, type Building } from "../town/Town.tsx";
import { townLessons, type TownLesson } from "./townLessons.ts";

const HEAD = { knew: "Knew before", done: "", going: "In progress", next: "Next lesson", todo: "To come" };
const BOX = {
  knew: "border border-border bg-surface",
  done: "border border-border bg-surface",
  going: "border-2 border-accent bg-accent-bg",
  next: "border-2 border-accent bg-accent-bg",
  todo: "border border-dashed border-border-hover text-text-muted",
};
const LANTERNS = { none: 0, great: 1, perfect: 3 };
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const textOf = (ids: string[]) => ids.map((id) => vocabById().get(id)?.simplified ?? "?");

function Sign({ b }: { b: TownLesson }) {
  const { completed, results } = b.lesson ?? {};
  const award = results?.award;
  const misses = results?.words.reduce((n, w) => n + w.misses, 0) ?? 0;
  return (
    <span className={`relative block min-h-16 rounded-md px-2.5 py-1.5 ${award ? `sign-metal ${award === "perfect" ? "gold" : "silver"}` : BOX[b.state]}`}>
      <span className="block text-xs font-medium text-text-muted">
        {b.lesson?.marked ? HEAD.knew : completed ? `${day(completed)}${award || !results ? "" : ` · ${missLabel(misses)}`}` : HEAD[b.state]}
      </span>
      <span className={`zh flex flex-wrap gap-x-2 text-[15px] leading-snug ${b.state === "todo" ? "" : "text-text"}`}>
        {textOf(b.words).map((w, i) => <span key={i}>{w}</span>)}
      </span>
      {award ? <AwardPanda fire={award === "perfect"} className="absolute! -right-2 -top-5 w-10" /> : null}
    </span>
  );
}

let lastOpened: number | null = null; // to come back to from a summary

export function LessonTown() {
  const navigate = useNavigate();
  const cameBack = useNavigationType() === "POP";
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const lessons = useLessons();
  const { runs, open } = useLessonRuns();
  const start = useStartLesson();
  const all = useMemo(
    () => townLessons(vocab, progress, lessons, Object.entries(runs).filter(([id]) => inProgress(runs, id))),
    [vocab, progress, lessons, runs],
  );
  const towns = useMemo(() => {
    const buildings = all.map((b, i): Building => ({ stage: b.stage, lanterns: LANTERNS[b.lesson?.results?.award ?? "none"], sign: <Sign b={b} />, label: `${kindAt(i).en}: ${textOf(b.words).join(" ")}` }));
    return Array.from({ length: Math.ceil(all.length / PER_TOWN) }, (_, n) => buildings.slice(n * PER_TOWN, (n + 1) * PER_TOWN));
  }, [all]);
  const found = all.findIndex((b) => b.state === "going" || b.state === "next");
  const now = found < 0 ? all.length - 1 : found;

  const road = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  const show = (place: number, smooth = false) => {
    const town = road.current?.children[Math.floor(place / PER_TOWN)]?.getBoundingClientRect();
    if (town) window.scrollBy({ top: town.top + depthOf(place) * town.height - innerHeight * 0.45, behavior: smooth ? "smooth" : "instant" });
  };
  // Opens at a building, and stays with it while progress loads, until the road is touched.
  const touched = useRef(false);
  useEffect(() => {
    const touch = () => void (touched.current = true);
    const on = ["pointerdown", "wheel", "keydown"];
    on.forEach((type) => window.addEventListener(type, touch, { passive: true }));
    return () => on.forEach((type) => window.removeEventListener(type, touch));
  }, []);
  useEffect(() => {
    if (!touched.current) show(cameBack && lastOpened !== null ? lastOpened : now);
  }, [now]);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setAway(!e.isIntersecting));
    seen.observe(spot.current!);
    return () => seen.disconnect();
  }, []);

  const tap = (place: number) => {
    lastOpened = place;
    navigate(`/review/lessons/summary/${encodeURIComponent(all[place].id ?? lessonIdFor(all[place].words))}`);
  };
  const b = all[now] as TownLesson | undefined;
  const run = b?.id ? runs[b.id]?.run : undefined;
  const ready = b?.state === "going" || b?.state === "next";
  const title = !ready ? "Every word has been seen"
    : !run ? "Start lesson"
    : exercisesDone(run) ? "Read the story" : `Continue part ${partNumber(run)} of ${PARTS}`;
  const act = () => {
    lastOpened = null; // back from a lesson: to where it goes on
    if (b?.state === "going") {
      open(b.id!);
      navigate(LESSON_PATH);
    } else if (b) start(b.words);
  };
  const townNow = Math.floor(now / PER_TOWN);

  return (
    <div className="mx-auto max-w-md">
      <div className="relative -mx-4 sm:mx-0">
        <div ref={road}>
          {towns.map((buildings, n) => <Town key={n} n={n} buildings={buildings} onOpen={tap} />)}
        </div>
        <div ref={spot} className="pointer-events-none absolute inset-x-0 h-24" style={{ top: `${((townNow + depthOf(now)) / towns.length) * 100}%` }} />
      </div>
      <div className="sticky bottom-0 z-10 -mx-4 border-t border-border bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:mx-0">
        {away ? (
          <button type="button" onClick={() => show(now, true)}
            className="absolute -top-14 right-4 min-h-11 rounded-full border border-border bg-surface px-4 text-sm text-text shadow-md">
            Now
          </button>
        ) : null}
        <DueFirst home="/review/lessons" />
        <div className="flex gap-2">
          <button type="button" onClick={act} disabled={!ready} data-tap="drop"
            className="block min-w-0 flex-1 rounded-lg border border-accent-border bg-accent-bg px-4 py-2 text-left text-accent-fg disabled:opacity-60">
            <span className="block font-display text-lg font-medium">{title}</span>
            <span className="zh block truncate text-sm text-accent-soft">{ready ? textOf(b.words).join("  ") : ""}</span>
          </button>
          <button type="button" onClick={() => navigate("/review/lessons/more")}
            className="rounded-lg border border-border bg-surface px-4 text-sm text-text">
            More
          </button>
        </div>
      </div>
    </div>
  );
}
