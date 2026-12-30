// The Lessons tab: towns where every lesson is a building with its words on a sign. Opens
// at the lesson to do now, with finished ones above and those to come below.

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useNavigationType, useParams } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab, vocabById } from "../data/useVocab.ts";
import { atStory, partNumber, PARTS } from "../lesson/engine.ts";
import { PART_NAMES } from "../lesson/parts.ts";
import { lessonIdFor } from "../lesson/lessonRows.ts";
import { useLessons } from "../lesson/lessons.ts";
import { inProgress, useLessonRuns } from "../lesson/runStore.ts";
import { LESSON_PATH, useStartLesson } from "../lesson/useStartLesson.ts";
import { missLabel } from "../lesson/WordResults.tsx";
import { DueFirst } from "../review/DueFirst.tsx";
import { AwardPanda } from "../panda/AwardPanda.tsx";
import { kindAt, PER_TOWN } from "../town/route.ts";
import { depthOf, Town, type Building } from "../town/Town.tsx";
import { LESSONS_PATH, moreFromLessonTown } from "../ui/lessonNavigation.ts";
import { TownWords } from "./TownWords.tsx";
import { lessonTheme } from "../lesson/themes.ts";
import { townLessons, townsOf, type TownLesson } from "./townLessons.ts";

const HEAD = { knew: "Knew before", done: "", going: "", next: "Next lesson", todo: "To come" };
const BOX = {
  knew: "border border-border bg-surface",
  done: "border border-border bg-surface",
  going: "border-[2.5px] border-[var(--mark)] bg-surface shadow-lg",
  next: "border-[2.5px] border-[var(--mark)] bg-surface shadow-lg",
  todo: "border border-dashed border-border-hover text-text-muted",
};
const LANTERNS = { none: 0, great: 1, perfect: 3 };
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const textOf = (ids: string[]) => ids.map((id) => vocabById().get(id)?.simplified ?? "?");

function Sign({ b }: { b: TownLesson }) {
  const { completed, results } = b.lesson ?? {};
  const award = results?.award;
  const misses = results?.words.reduce((n, w) => n + w.misses, 0) ?? 0;
  const now = b.state === "going" || b.state === "next";
  return (
    <span className={`relative block min-h-16 rounded-md px-2.5 py-1.5 ${award ? `sign-metal ${award === "perfect" ? "gold" : "silver"}` : BOX[b.state]}`}>
      <span className={`block truncate text-xs ${now ? "font-semibold text-highlight" : "font-medium text-text-muted"}`}>
        {b.lesson?.marked ? HEAD.knew : completed ? `${day(completed)}${award || !results ? "" : ` · ${missLabel(misses)}`}` : b.part ? `Part ${b.part} of ${PARTS} · ${PART_NAMES[b.part - 1]}` : HEAD[b.state]}
      </span>
      {b.part ? <PartSteps part={b.part} /> : null}
      <span className={`block truncate text-xs ${now ? "text-text" : "text-text-muted"}`}>{lessonTheme(b.words, vocabById()).label}</span>
      <span className={`zh flex max-h-[2.75em] flex-wrap gap-x-2 overflow-hidden text-[15px] leading-snug ${b.state === "todo" ? "" : now ? "font-medium text-text" : "text-text"}`}>
        {textOf(b.words.slice(0, 5)).map((w, i) => <span key={i}>{w}</span>)}
        {b.words.length > 5 && <span>+{b.words.length - 5}</span>}
      </span>
      {award ? <AwardPanda fire={award === "perfect"} className="absolute! -right-2 -top-5 w-10" /> : null}
    </span>
  );
}

function PartSteps({ part }: { part: number }) {
  return (
    <span className="my-1 flex gap-0.5">
      {PART_NAMES.map((name, i) => (
        <span key={name} className={`h-1 flex-1 rounded-full ${i + 1 < part ? "bg-accent" : i + 1 === part ? "bg-[var(--mark)]" : "bg-border"}`} />
      ))}
    </span>
  );
}

let lastOpened: number | null = null; // to come back to from a summary

export function LessonTown() {
  const { town } = useParams();
  const vocab = useVocab();
  const { data: progress } = useProgress();
  const lessons = useLessons();
  const { runs } = useLessonRuns();
  const all = useMemo(
    () => townLessons(vocab, progress, lessons, Object.entries(runs).filter(([id]) => inProgress(runs, id))),
    [vocab, progress, lessons, runs],
  );
  const towns = useMemo(() => townsOf(all, vocabById()), [all]);
  if (town && towns[Number(town)]) return <TownWords n={Number(town)} lessons={towns[Number(town)].lessons} />;
  const target = all.find((b) => b.state === "going" || b.state === "next") ?? all.at(-1);
  return <Road towns={towns} b={target} />;
}

function Road({ towns, b }: { towns: ReturnType<typeof townsOf>; b?: TownLesson }) {
  const navigate = useNavigate();
  const { key, state } = useLocation();
  const cameBack = useNavigationType() === "POP";
  const goToNow = !cameBack && state?.lessonsNow === true;
  const { runs, open } = useLessonRuns();
  const start = useStartLesson();
  const townNow = towns.findIndex((t) => b && t.lessons.includes(b));
  const now = b ? townNow * PER_TOWN + towns[townNow].lessons.indexOf(b) : -1;
  const buildings = useMemo(() => towns.map(({ lessons }, n) =>
    lessons.map((lesson, i): Building => ({
      stage: lesson.stage,
      now: lesson === b,
      words: lesson.words.length,
      lanterns: LANTERNS[lesson.lesson?.results?.award ?? "none"],
      sign: <Sign b={lesson} />,
      label: `${kindAt(n * PER_TOWN + i).en}: ${textOf(lesson.words).join(" ")}${lesson.part ? `, part ${lesson.part} of ${PARTS}` : ""}`,
    })),
  ), [towns, b]);
  const road = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  const show = (place: number, smooth = false) => {
    const index = Math.floor(place / PER_TOWN);
    const town = road.current?.children[index]?.getBoundingClientRect();
    if (town) window.scrollBy({ top: town.top + depthOf(place, towns[index].lessons.length) * town.height - innerHeight * 0.45, behavior: smooth ? "smooth" : "instant" });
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
    touched.current = false;
    if (goToNow) lastOpened = null;
  }, [key, goToNow]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!touched.current) show(cameBack && lastOpened !== null ? lastOpened : now);
    });
    return () => cancelAnimationFrame(frame);
  }, [key, cameBack, now, towns]);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setAway(!e.isIntersecting));
    if (spot.current) seen.observe(spot.current);
    return () => seen.disconnect();
  }, [townNow]);

  const tap = (place: number) => {
    lastOpened = place;
    const lesson = towns[Math.floor(place / PER_TOWN)].lessons[place % PER_TOWN];
    navigate(`/review/lessons/summary/${encodeURIComponent(lesson.id ?? lessonIdFor(lesson.words))}`);
  };
  const run = b?.id ? runs[b.id]?.run : undefined;
  const ready = b?.state === "going" || b?.state === "next";
  const title = !ready ? "Every word has been seen"
    : !run ? "Start lesson"
    : atStory(run) ? "Read the story" : `Continue part ${partNumber(run)} of ${PARTS}`;
  const act = () => {
    lastOpened = null; // back from a lesson: to where it goes on
    if (b?.state === "going") {
      open(b.id!);
      navigate(LESSON_PATH);
    } else if (b) start(b.words);
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="relative -mx-4 sm:mx-0">
        <div ref={road}>
          {towns.map(({ theme }, n) => (
            <Town key={n} n={n} theme={theme} buildings={buildings[n]} onOpen={tap}
              current={now} marker={townNow === n ? <div ref={spot} className="pointer-events-none absolute inset-x-0 h-24" /> : null}
              onBoard={() => {
                lastOpened = n * PER_TOWN;
                navigate(`/review/lessons/town/${n}`);
              }}
            />
          ))}
        </div>
      </div>
      <div className="pb-thumb sticky bottom-0 z-10 -mx-4 border-t border-border bg-surface px-4 pt-3 sm:mx-0">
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
          <button type="button" onClick={() => navigate(`${LESSONS_PATH}/more`, { state: moreFromLessonTown })}
            className="rounded-lg border border-border bg-surface px-4 text-sm text-text">
            More
          </button>
        </div>
      </div>
    </div>
  );
}
