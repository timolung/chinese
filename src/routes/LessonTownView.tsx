// A lesson as its town, wherever one is shown. Connects src/lesson to src/town.

import { useMemo } from "react";
import { vocabById } from "../data/useVocab.ts";
import { PARTS } from "../lesson/engine.ts";
import { wordIdsOf } from "../lesson/lessonRows.ts";
import { useLessons } from "../lesson/lessons.ts";
import { PART_NAMES } from "../lesson/parts.ts";
import { useLessonRuns } from "../lesson/runStore.ts";
import { lessonTheme } from "../lesson/themes.ts";
import { AwardPanda } from "../panda/AwardPanda.tsx";
import { lookOf } from "../town/route.ts";
import type { Stop } from "../town/NowStop.tsx";
import { Town } from "../town/Town.tsx";
import { begunLessons, partsDone, type RoadLesson } from "./lessonRoad.ts";

const LANTERNS = { great: 1, perfect: 3 };
const AWARDS = { great: "Great lesson", perfect: "Perfect lesson" };
const DROPS = { great: "[--drop:var(--silver-2)]", perfect: "[--drop:var(--gold-halo)]" }; // of a tap anywhere in its town
const TAPS = { great: "shine", perfect: "glint" }; // on the board
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export function LessonTownView({ lesson: l, place, now = false, toCome = "", starts, isNew = false, board = true, onOpen, onPart, stop, onTest }: {
  lesson: RoadLesson;
  place: number; // on the road, from 0
  now?: boolean; // the one to do now
  toCome?: string; // on the board of one to come
  starts?: string; // the HSK level that begins here, still to come
  isNew?: boolean; // its last building has just gone up
  board?: boolean;
  onOpen?: () => void; // its words
  onPart?: (part: number) => void; // a part that is done, from 0
  stop?: Omit<Stop, "hint">; // starts its next part
  onTest?: () => void; // the test to jump to that level
}) {
  const look = useMemo(() => lookOf(l.id, place), [l.id, place]);
  const up = partsDone(l);
  const finished = !!l.lesson && !l.part;
  const later = !now && !finished && !l.part;
  const award = l.part ? null : l.lesson?.results?.award;
  const town = (
    <Town look={look} signs={PART_NAMES} up={up} now={now} later={later} isNew={isNew} lanternsEach={award ? LANTERNS[award] : 0}
      onBuilding={onPart}
      stop={stop && up < PARTS ? { ...stop, hint: `${PART_NAMES[up]}, ${up + 1} of ${PARTS}` } : undefined}>
      {board ? (
        <Board lesson={l} onOpen={onOpen} award={award}
          status={now || l.part ? `Part ${up + 1} of ${PARTS}` : l.lesson ? `${award ? AWARDS[award] : "Done"} · ${day(l.lesson.completed!)}` : starts ? `${starts} starts here` : toCome}
          look={award ? `sign-metal ${award === "perfect" ? "gold" : "silver"}`
            : now ? "border-[2.5px] border-[var(--mark)] bg-surface [--drop:var(--drop-clay)]"
            : finished ? "border-[2.5px] border-[var(--mark-sage)] bg-surface"
            : later ? "border border-dashed border-border-hover bg-surface" : "border border-accent-border bg-surface"}
          tone={now ? "font-semibold text-highlight" : award ? "font-semibold text-[var(--metal-text)]" : finished ? "text-accent" : "text-text-muted"}
          words={later ? "text-text-muted" : "text-text"} />
      ) : null}
      {starts && later ? (
        <button type="button" onClick={onTest}
          className="absolute! top-[calc(5%+3.75rem)] left-1/2 min-h-11 -translate-x-1/2 rounded-full border border-accent-border bg-accent-bg px-5 text-sm font-medium whitespace-nowrap text-accent-fg shadow-md">
          Test into {starts}
        </button>
      ) : null}
    </Town>
  );
  return award ? <div className={`contents ${DROPS[award]}`}>{town}</div> : town;
}

function Board({ lesson: { words }, status, award, look, tone, words: ink, onOpen }: {
  lesson: RoadLesson;
  status: string;
  award?: "great" | "perfect" | null;
  look: string;
  tone: string; // colors of the line above the words, and of the words
  words: string;
  onOpen?: () => void;
}) {
  const more = words.length - 5;
  const content = (
    <>
      <span className={`flex justify-between gap-2 text-xs ${tone}`}>
        <span className="truncate">{lessonTheme(words, vocabById())}</span>
        <span className={`shrink-0 ${award ? "mr-7" : ""}`}>{status}{onOpen ? " ›" : ""}</span>
      </span>
      <span className="flex gap-2">
        <span className={`zh truncate text-lg leading-snug [word-spacing:0.35rem] ${ink}`}>
          {words.slice(0, 5).map((id) => vocabById().get(id)?.simplified ?? "?").join(" ")}
        </span>
        {more > 0 ? <span className="self-center text-xs text-text-muted">+{more}</span> : null}
      </span>
    </>
  );
  const box = `block w-full rounded-lg px-3 py-1 text-left ${look}`;
  return (
    <div className="absolute! inset-x-[4%] top-[5%]">
      {onOpen ? (
        <button type="button" onClick={onOpen} data-tap={award ? TAPS[award] : "drop"} className={`relative ${box}`}>{content}</button>
      ) : (
        <div className={box}>{content}</div>
      )}
      {/* Beside the button, as it reaches past it and a drop is cut off at the edge. */}
      {award ? <AwardPanda fire={award === "perfect"} className="tap-star pointer-events-none absolute! -right-2 -top-6 w-11" /> : null}
    </div>
  );
}

// The town of a saved lesson, away from the road.
export function OneLessonTown({ id, ...view }: { id: string; now?: boolean; isNew?: boolean; board?: boolean; stop?: Omit<Stop, "hint"> }) {
  const lessons = useLessons();
  const { runs } = useLessonRuns();
  const begun = useMemo(() => begunLessons(lessons, runs), [lessons, runs]);
  const place = begun.findIndex((l) => l.id === id);
  return (
    <LessonTownView lesson={begun[place] ?? { id, words: wordIdsOf(id) }} place={place < 0 ? begun.length : place} {...view} />
  );
}
