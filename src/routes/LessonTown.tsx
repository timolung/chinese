// The Lessons tab: one road through the towns of all lessons, a town each. Opens at the lesson
// to do now, with finished ones above and every one to come below.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab, vocabById } from "../data/useVocab.ts";
import { atStory, PARTS } from "../lesson/engine.ts";
import { useLessons } from "../lesson/lessons.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import { LESSON_PATH, useStartLesson } from "../lesson/useStartLesson.ts";
import { TOP } from "../placement/levelTest.ts";
import { DueFirst } from "../review/DueFirst.tsx";
import { TOWN_RATIO } from "../town/Town.tsx";
import { Banner } from "../ui/Banner.tsx";
import { BottomSheet } from "../ui/BottomSheet.tsx";
import { LESSONS_PATH, moreFromLessonTown } from "../ui/lessonNavigation.ts";
import { jumpPath, LessonDetails } from "./LessonDetails.tsx";
import { lessonRoad, lessonsBefore, partsDone, roadLevels } from "./lessonRoad.ts";
import { LessonTownView } from "./LessonTownView.tsx";
import { levelName, RoadLevels } from "./RoadLevels.tsx";

const PILL = "min-h-11 rounded-full border border-border bg-surface px-4 text-sm text-text shadow-md";

export function LessonTown() {
  const navigate = useNavigate();
  const vocab = useVocab();
  const { data: progress, reloading } = useProgress();
  const lessons = useLessons();
  const { runs, open } = useLessonRuns();
  const start = useStartLesson();
  const { road, now } = useMemo(() => lessonRoad(vocab, progress, lessons, runs), [vocab, progress, lessons, runs]);
  const levels = useMemo(() => roadLevels(road, vocabById()), [road]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);

  const at = now < 0 ? road.length - 1 : now; // nothing left to do: the last one
  const current = road[now];
  const { box, bar, near, middle, away, show } = useRoad(road.length, at, current ? partsDone(current) : 0);
  const run = current?.part ? runs[current.id].run : undefined;
  const title = !current ? "Every word has been seen"
    : !run ? "Start lesson"
    : atStory(run) ? "Read the story" : `Continue part ${current.part} of ${PARTS}`;
  const starts = new Map(levels.slice(1).map((l) => [l.at, `${levelName(l.level)} starts here`]));
  const seen = vocabById().get(road[middle]?.words[0])?.hsk_level;
  const isNew = useMemo(() => !Object.values(progress).some((r) => r.status !== "new"), [progress]);
  const act = () => {
    if (!current) return;
    if (!run) return start(current.words);
    open(current.id);
    navigate(LESSON_PATH);
  };

  return (
    <div className="mx-auto max-w-md">
      <div ref={box} className="relative -mx-4 sm:mx-0" style={{ aspectRatio: `1 / ${road.length * TOWN_RATIO}` }}>
        {road.slice(near[0], near[1]).map((l, i) => {
          const place = near[0] + i;
          return (
            <div key={l.id} className="absolute inset-x-0" style={{ top: `${(place / road.length) * 100}%` }}>
              <LessonTownView lesson={l} place={place} now={place === now} 
                toCome={starts.get(place) ?? (place === now + 1 ? "Next lesson" : "Jump here")}
                onOpen={() => setOpenId(l.id)} onNow={act} />
            </div>
          );
        })}
      </div>
      <div ref={bar} className="pb-thumb sticky bottom-0 z-10 -mx-4 border-t border-border bg-surface px-4 pt-3 sm:mx-0">
        {away ? (
          <div className="pointer-events-none absolute inset-x-4 -top-14 flex justify-between [&>button]:pointer-events-auto">
            {levels.length ? (
              <button type="button" onClick={() => setChoosing(true)} className={PILL}>
                {seen ? levelName(seen) : "HSK levels"}
              </button>
            ) : <span />}
            <button type="button" onClick={() => show(at)} className={PILL}>Now</button>
          </div>
        ) : null}
        <DueFirst home={LESSONS_PATH} />
        {isNew && !reloading ? (
          <Banner action="Test my level" onClick={() => navigate(jumpPath())}>Know some Chinese?</Banner>
        ) : null}
        <div className="flex gap-2">
          <button type="button" onClick={act} disabled={!current} data-tap="drop"
            className="min-h-12 min-w-0 flex-1 rounded-lg border border-accent-border bg-accent-bg px-4 py-2 text-left font-display text-lg font-medium text-accent-fg disabled:opacity-60">
            {title}
          </button>
          <button type="button" onClick={() => navigate(`${LESSONS_PATH}/more`, { state: moreFromLessonTown })}
            className="rounded-lg border border-border bg-surface px-4 text-sm text-text">
            More
          </button>
        </div>
      </div>
      {choosing ? (
        <RoadLevels levels={levels} seen={seen ?? 0} onClose={() => setChoosing(false)}
          onGo={(place) => {
            setChoosing(false);
            show(place);
          }}
          onTest={levels[0].level < TOP ? () => navigate(jumpPath()) : undefined} />
      ) : null}
      {openId ? (
        <BottomSheet label="Lesson" onClose={() => setOpenId(null)}>
          <LessonDetails id={openId} title="font-display text-2xl font-medium"
            before={lessonsBefore(road, openId, vocabById()).length} />
        </BottomSheet>
      ) : null}
    </div>
  );
}

// Which towns are near the screen, and the way to the one to do now. Every town has the same
// height, so where one is follows from its number.
function useRoad(count: number, now: number, done: number) {
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const [near, setNear] = useState<[number, number]>([0, 0]);
  const [middle, setMiddle] = useState(0); // the town in the middle of the screen
  const [away, setAway] = useState(false);
  const { key } = useLocation();

  // How far the page is from showing a town.
  const distance = useCallback((place: number) => {
    const { top, height } = box.current!.getBoundingClientRect();
    const town = height / count;
    const header = document.querySelector("header")?.offsetHeight ?? 0;
    const missing = town - (innerHeight - header - bar.current!.offsetHeight);
    // No room for all of it: its lower end, once the part to do is there.
    return top + place * town - header + (place === now && done > 2 ? Math.max(0, missing) : 0);
  }, [count, now, done]);
  // Glides to a town close by, but not past hundreds.
  const show = useCallback((place: number, behavior?: ScrollBehavior) => {
    if (!count) return;
    const top = distance(place);
    window.scrollBy({ top, behavior: behavior ?? (Math.abs(top) < 10 * innerHeight ? "smooth" : "instant") });
  }, [count, distance]);

  useEffect(() => {
    if (!count) return;
    const look = () => {
      if (!box.current) return; // a last scroll while the page is left
      const { top, height } = box.current.getBoundingClientRect();
      const first = Math.floor((-top / height) * count);
      setMiddle(Math.max(0, Math.min(count - 1, Math.floor(((innerHeight / 2 - top) / height) * count))));
      const [from, to] = [Math.max(0, first - 2), Math.min(count, first + 5)];
      setNear((old) => (old[0] === from && old[1] === to ? old : [from, to]));
      setAway(Math.abs(distance(now)) > (height / count) * 0.7);
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    return () => {
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
    };
  }, [count, distance, now]);

  // Opens there, also when Lessons is tapped again, and stays with it while progress loads,
  // until the page is touched.
  useEffect(() => {
    const touch = () => void (touched.current = true);
    const on = ["pointerdown", "wheel", "keydown"];
    on.forEach((type) => window.addEventListener(type, touch, { passive: true }));
    return () => on.forEach((type) => window.removeEventListener(type, touch));
  }, []);
  useEffect(() => void (touched.current = false), [key]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!touched.current) show(now, "instant");
    });
    return () => cancelAnimationFrame(frame);
  }, [key, show, now]);

  return { box, bar, near, middle, away, show };
}
