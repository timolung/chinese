// The Lessons tab: one road through the towns of all lessons, a town each. Opens at the lesson
// to do now, with finished ones above and every one to come below.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useProgress } from "../data/useProgress.ts";
import { useVocab, vocabById } from "../data/useVocab.ts";
import { atStory, PARTS } from "../lesson/engine.ts";
import { resetSkipped } from "../lesson/jump.ts";
import { useLessons } from "../lesson/lessons.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import { LESSON_PATH, useStartLesson } from "../lesson/useStartLesson.ts";
import { ReviewFirst } from "../review/ReviewFirst.tsx";
import { useDueCards } from "../review/useDueCards.ts";
import { RoadStart } from "../town/RoadStart.tsx";
import { TOWN_RATIO } from "../town/Town.tsx";
import { BottomSheet } from "../ui/BottomSheet.tsx";
import { LESSONS_PATH } from "../ui/lessonNavigation.ts";
import { ConfirmReset } from "./ConfirmReset.tsx";
import { JourneyEnd } from "./JourneyEnd.tsx";
import { jumpPath, LessonDetails } from "./LessonDetails.tsx";
import { LessonPartDetails } from "./LessonPartDetails.tsx";
import { lessonRoad, lessonsBefore, partsDone, roadLevels, skippedFrom } from "./lessonRoad.ts";
import { LessonTownView } from "./LessonTownView.tsx";
import { RoadFoot } from "./RoadFoot.tsx";
import { levelName } from "./roadNames.ts";

const MANY_DUE = 50; // flashcards: from here on the panda holds a stop sign
const AIR = 12; // over a town that is gone to
const BELOW = 28; // how far the button of the last part reaches past its town, and a little air
const covers = (what: string) => document.querySelector<HTMLElement>(what)?.offsetHeight ?? 0; // of the screen

export function LessonTown() {
  const navigate = useNavigate();
  const vocab = useVocab();
  const { data: progress, reloading } = useProgress();
  const lessons = useLessons();
  const { runs, open, setAside } = useLessonRuns();
  const start = useStartLesson();
  const { road, now } = useMemo(() => lessonRoad(vocab, progress, lessons, runs), [vocab, progress, lessons, runs]);
  const levels = useMemo(() => roadLevels(road, vocabById()), [road]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [openPart, setOpenPart] = useState<{ id: string; part: number } | null>(null);
  const [resetting, setResetting] = useState<string[]>();

  const places = road.length + 1; // the end of the road is one too
  const at = now < 0 ? road.length : now;
  const current = road[now];
  const { box, near, middle, away, past, show, follow } = useRoad(places, at, current ? partsDone(current) : 0);
  const goToEnd = useCallback(() => show(places - 1), [show, places]);
  const run = current?.part ? runs[current.id].run : undefined;
  const name = !run ? "Start lesson"
    : atStory(run) && !run.opening?.length ? "Read the story" : `Continue part ${current!.part} of ${PARTS}`;
  const toCome = levels.filter((l) => l.left);
  const starts = new Map(toCome.slice(1).map((l) => [l.at, levelName(l.level)]));
  const seen = vocabById().get(road[middle]?.words[0])?.hsk_level;
  const isNew = useMemo(() => !Object.values(progress).some((r) => r.status !== "new"), [progress]);
  const up = past && seen ? toCome.find((l) => l.level > seen) : undefined;
  const { due, review } = useDueCards(LESSONS_PATH);
  const reset = (ids: string[]) => {
    resetSkipped(ids);
    setAside();
    setResetting(undefined);
    setOpenId(null);
    follow();
  };
  const act = () => {
    if (!current) return;
    if (!run) return start(current.words);
    open(current.id);
    navigate(LESSON_PATH);
  };

  const halt = due >= MANY_DUE;
  const says = isNew && !due && !reloading ? (
    <PandaSays onClick={() => navigate(jumpPath())}><b className={MARKED}>Know some Chinese?</b><br />Test my level</PandaSays>
  ) : halt ? (
    <PandaSays onClick={review}>Review your<br /><b className={MARKED}>{due.toLocaleString()} cards</b> first!</PandaSays>
  ) : undefined;

  return (
    <div className="mx-auto max-w-md">
      <div className="-mx-4 -mt-6 sm:mx-0"><RoadStart /></div>
      <div ref={box} className="relative -mx-4 sm:mx-0" style={{ aspectRatio: `1 / ${places * TOWN_RATIO}` }}>
        {road.slice(near[0], near[1]).map((l, i) => {
          const place = near[0] + i;
          return (
            <div key={l.id} className="absolute inset-x-0" style={{ top: `${(place / places) * 100}%` }}>
              <LessonTownView lesson={l} place={place} now={place === now} starts={starts.get(place)}
                toCome={place === now + 1 ? "Next lesson" : "Jump here"} onTest={() => navigate(jumpPath(l.id))}
                onOpen={() => setOpenId(l.id)} onPart={(part) => setOpenPart({ id: l.id, part })}
                stop={place === now ? { label: run ? "Continue" : "Start", name, onStart: act, says, halt, quiet: due > 0 } : undefined} />
            </div>
          );
        })}
        {near[1] === places ? (
          <div className="absolute inset-x-0" style={{ top: `${(road.length / places) * 100}%` }}>
            <JourneyEnd left={now < 0 ? 0 : road.filter((l) => l.part || !l.lesson).length} ready={!reloading} goThere={goToEnd} />
          </div>
        ) : null}
      </div>
      <RoadFoot jump={away && up ? { label: `Jump to ${levelName(up.level)}`, go: () => show(up.at) } : undefined}
        toNow={away ? () => show(at) : undefined}>
        {due ? <ReviewFirst due={due} onStart={review} /> : null}
      </RoadFoot>
      {openId ? (
        <BottomSheet label="Lesson" onClose={() => setOpenId(null)}>
          <LessonDetails id={openId} title="font-display text-2xl font-medium"
            before={lessonsBefore(road, openId, vocabById()).length}
            onReset={() => setResetting(skippedFrom(road, openId))} />
        </BottomSheet>
      ) : null}
      {openPart ? (
        <BottomSheet label="Lesson part" onClose={() => setOpenPart(null)}>
          <LessonPartDetails {...openPart} />
        </BottomSheet>
      ) : null}
      {resetting ? (
        <ConfirmReset count={resetting.length} onNo={() => setResetting(undefined)} onYes={() => reset(resetting)} />
      ) : null}
    </div>
  );
}

// What the panda by the lesson to do now says, and where a tap on it leads.
const MARKED = "font-semibold text-highlight"; // what matters in it
function PandaSays({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} data-tap="drop"
      className="pointer-events-auto min-h-11 rounded-lg border border-highlight-border bg-surface px-3 py-1 text-left text-xs leading-snug whitespace-nowrap text-text shadow-md">
      {children} ›
    </button>
  );
}

// Which towns are near the screen, and the way to the one to do now. Every town has the same
// height, so where one is follows from its number.
function useRoad(count: number, now: number, done: number) {
  const box = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const [near, setNear] = useState<[number, number]>([0, 0]);
  const [middle, setMiddle] = useState(0); // the town in the middle of the screen
  const [away, setAway] = useState(false);
  const [past, setPast] = useState(false); // scrolled down until the one to do now is out of sight
  const { key } = useLocation();

  // How far the page is from showing a town.
  const distance = useCallback((place: number) => {
    // Not all of a town fits: its lower end shows once the part to do is there. That comes a
    // part sooner with the flashcards over the foot of the page.
    const cards = covers("[data-review-first]");
    const low = done > (cards ? 1 : 2);
    if (place === 0 && now === 0 && !low) return -scrollY; // with the start of the road
    const { top, height } = box.current!.getBoundingClientRect();
    const town = height / count;
    const start = top + place * town - covers("header");
    if (place !== now) return start - AIR;
    const room = innerHeight - covers("header") - covers("nav[aria-label=Main]") - cards;
    return start + (low ? Math.max(0, town + BELOW - room) : 0);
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
      const below = top + ((now + 1) / count) * height <= covers("header");
      setPast(below);
      setAway(below || distance(now) > (height / count) * 0.7);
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

  // Go back to the one to do now when it changes.
  const follow = () => void (touched.current = false);
  return { box, near, middle, away, past, show, follow };
}
