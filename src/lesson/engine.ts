// Lesson progression, as a pure reducer. Each word climbs flashcard →
// fill-in → build the sentence → translate on its own: right answers move
// it up, misses move it back a stage that then has to be re-earned. A missed
// translation stays where it is and takes two right: that sentence, then
// another. A word not known on its first flashcard gets a second fill-in.
// Knows nothing about sentences; the caller says which stages a word has.
//
// The lesson is split into parts with a stop in between, so it can be spread
// over days. The run is the whole lesson; a part is only how far along it is.

import type { Check } from "./checks.ts";
import { afterSentence, type SavedFire } from "./fire.ts";

// translate goes either way: into Chinese or into English (stageItem in
// lessonItem.ts).
export const STAGES = ["flash", "fill", "order", "translate"] as const;
export type Stage = (typeof STAGES)[number];

// partial: "Hard" on a flashcard, "Close" on a translation.
export type Outcome = "correct" | "partial" | "miss";

export type WordRun = {
  id: string;
  stage: number; // index into STAGES
  credit: number; // toward the next stage: correct 2, partial 1
  // Stage lost to a miss. Until the word is back there, each stage needs
  // two correct answers. Past the last stage for a missed translation.
  // 0 = nothing to re-earn.
  recoverTo: number;
  shown: number; // exercises so far
  last: number; // turn it was last shown on, -1 = never
  misses: number;
  // Of those, on translate. Missing on runs saved before these existed.
  translateMisses?: number;
  translateOff?: boolean; // translate skipped, missed or only close
  isNew?: boolean; // missed its first flashcard; until it leaves fill-in
  lapsed: boolean; // already sent back to flashcard review this run
  state: "active" | "done" | "aside"; // aside: hit MAX_EXERCISES
  used: string[]; // sentence ids, oldest first
  // Sentences from earlier times through this lesson, oldest first.
  seen?: string[];
  // The sentence just missed, to be tried again. Only once: missing it again
  // moves on to others.
  retry?: string;
};

// reviews, cards: sentences and flashcards on other words mixed in
// (mixedReview.ts). checks: tone, sound and meaning (checks.ts). They don't take
// a turn. part: from 0, never the story. All missing on runs saved before they
// existed.
export type Run = {
  turn: number;
  fire?: SavedFire;
  words: WordRun[];
  reviews?: { id: string; turn: number }[];
  cards?: { id: string; turn: number }[];
  checks?: Check[]; // done
  part?: number;
  firstPass?: number; // first looks left, before the opening repeats
  opening?: string[]; // remaining flashcards before sentences or the closing story
};

export type Available = (wordId: string, stage: Stage) => boolean;

export const MAX_EXERCISES = 10; // per word, so a lesson always ends
const SPACING = 2; // other exercises between two showings of a word

// The stage words climb to in each part with exercises: past fill-in, then all
// the way. The closing story is one more part.
const PART_ENDS = [STAGES.indexOf("order"), STAGES.length];
export const PARTS = PART_ENDS.length + 1;

const partEnd = (run: Run) => PART_ENDS[run.part ?? 0];
const CREDIT = { correct: 2, partial: 1, miss: 0 };

const MAX_SEEN = 12; // per word, to keep the saved lesson small

export type Seen = Record<string, string[]>; // by word id

// Every sentence each word has had, for the next time through the lesson.
export function seenIn(run: Run): Seen {
  return Object.fromEntries(
    run.words.map((w) => [
      w.id,
      [...(w.seen ?? []).filter((id) => !w.used.includes(id)), ...w.used].slice(-MAX_SEEN),
    ]),
  );
}

export function startRun(wordIds: string[], seen: Seen = {}): Run {
  return {
    turn: 0,
    checks: [],
    words: wordIds.map((id) => ({
      id,
      stage: 0,
      credit: 0,
      recoverTo: 0,
      shown: 0,
      last: -1,
      misses: 0,
      lapsed: false,
      state: "active",
      used: [],
      ...(seen[id]?.length ? { seen: seen[id] } : {}),
    })),
  };
}

// The word to practise now; null when the part is over. Lowest stage first, so
// words move up roughly together, skipping words shown too recently. A part
// also ends when only such words are left: they catch up in the next one
// rather than come up again and again.
export function nextWord(run: Run): WordRun | null {
  const active = run.words.filter((w) => w.state === "active");
  const gap = Math.min(SPACING, active.length - 1);
  const ready = active.filter(
    (w) => w.stage < partEnd(run) && (w.last < 0 || w.last < run.turn - gap),
  );
  if (ready.length === 0) return null;
  return ready.reduce((a, b) =>
    b.stage < a.stage || (b.stage === a.stage && b.last < a.last) ? b : a,
  );
}

// Every word finished or set aside: only the story is left.
export function exercisesDone(run: Run): boolean {
  return run.words.every((w) => w.state !== "active");
}

// Words through the current part.
export function wordsThrough(run: Run): number {
  return run.words.filter((w) => w.state !== "active" || w.stage >= partEnd(run)).length;
}

// The part to do now, from 1. At the stop between two parts, the next one.
export function partNumber(run: Run): number {
  return exercisesDone(run) ? PARTS : (run.part ?? 0) + (nextWord(run) ? 1 : 2);
}

export function startNextPart(run: Run): Run {
  return { ...run, part: (run.part ?? 0) + 1 };
}

function stageAbove(w: WordRun, available: Available): number {
  let s = w.stage + 1;
  while (s < STAGES.length && !available(w.id, STAGES[s])) s++;
  return s;
}

function stageBelow(w: WordRun, available: Available): number {
  let s = w.stage - 1;
  while (s > 0 && !available(w.id, STAGES[s])) s--;
  return Math.max(0, s); // every word has a flashcard
}

function climb(w: WordRun, available: Available): WordRun {
  const stage = stageAbove(w, available);
  return {
    ...w,
    stage,
    credit: 0,
    isNew: w.isNew && w.stage === 0,
    recoverTo: stage >= w.recoverTo ? 0 : w.recoverTo,
    state: stage >= STAGES.length ? "done" : w.state,
  };
}

function applyOutcome(
  w: WordRun,
  outcome: Outcome,
  available: Available,
  another: boolean,
): WordRun {
  const newFill = !!w.isNew && STAGES[w.stage] === "fill";
  if (outcome === "miss") {
    // The first flashcard introduces the word; not knowing it is expected.
    if (w.shown === 0) return { ...w, credit: 0, isNew: true };
    // The second fill-in is extra practice: try it again, don't start over.
    if (newFill && w.credit > 0) return { ...w, misses: w.misses + 1 };
    const translating = STAGES[w.stage] === "translate";
    return {
      ...w,
      stage: translating ? w.stage : stageBelow(w, available),
      credit: 0,
      recoverTo: translating ? STAGES.length : Math.max(w.recoverTo, w.stage, 1),
      misses: w.misses + 1,
      isNew: w.isNew && w.stage === 0,
    };
  }
  const credit = w.credit + CREDIT[outcome];
  const need = w.stage < w.recoverTo || (newFill && another) ? 4 : 2;
  return credit >= need ? climb(w, available) : { ...w, credit };
}

function replace(run: Run, next: WordRun, turn: number): Run {
  return { ...run, turn, words: run.words.map((w) => (w.id === next.id ? next : w)) };
}

// Apply the current exercise's outcome and move on. another: the word has more
// sentences to fill in than this one.
export function grade(
  run: Run,
  result: { outcome: Outcome; sentenceId?: string; lapsed?: boolean; another?: boolean },
  available: Available,
): Run {
  const w = nextWord(run);
  if (!w) return run;
  const n = applyOutcome(w, result.outcome, available, !!result.another);
  const translateOff = STAGES[w.stage] === "translate" && result.outcome !== "correct";
  const shown = w.shown + 1;
  const { sentenceId } = result;
  return replace(
    // Only a fill-in is ever found wrong by the app.
    STAGES[w.stage] === "flash"
      ? run
      : { ...run, fire: afterSentence(run.fire, result.outcome, STAGES[w.stage] === "fill") },
    {
      ...n,
      shown,
      last: run.turn,
      lapsed: w.lapsed || !!result.lapsed,
      translateOff: w.translateOff || translateOff,
      translateMisses: (w.translateMisses ?? 0) + (translateOff ? n.misses - w.misses : 0),
      state: n.state === "active" && shown >= MAX_EXERCISES ? "aside" : n.state,
      used: sentenceId
        ? [...w.used.filter((id) => id !== sentenceId), sentenceId]
        : w.used,
      retry: !sentenceId
        ? w.retry
        : result.outcome === "miss" && w.retry !== sentenceId
          ? sentenceId
          : undefined,
    },
    run.turn + 1,
  );
}

// The current stage can't be shown after all (the sentence data changed
// under a saved lesson): move the word past it without counting an exercise.
export function skipStage(run: Run, available: Available): Run {
  const w = nextWord(run);
  return w ? replace(run, climb(w, available), run.turn) : run;
}

// The learner chose not to translate: the word is finished without it.
export function skipTranslate(run: Run): Run {
  const w = nextWord(run);
  if (!w || STAGES[w.stage] !== "translate") return run;
  return replace(run, { ...w, state: "done", translateOff: true }, run.turn);
}

// 0–1 for the progress bar. Goes down when a word drops back.
export function progressOf(run: Run): number {
  const total = run.words.length * STAGES.length;
  const done = run.words.reduce(
    (n, w) => n + (w.state === "active" ? w.stage : STAGES.length),
    0,
  );
  return total ? done / total : 1;
}
