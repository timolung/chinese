// Lesson progression, as a pure reducer. Each word climbs flashcard →
// fill-in → build the sentence → translate on its own: right answers move
// it up. After a wrong sentence it shows its flashcard and then asks the same kind of
// exercise again; after a close one, just that. A
// word not known on its first flashcard gets a second fill-in.
// Knows nothing about sentences; the caller says which stages a word has.
//
// The lesson is split into parts with a stop in between, so it can be spread
// over days. The run is the whole lesson; a part is only how far along it is.
// A finished part stays finished: a word put back is practised in this one.

import type { Check } from "./checks.ts";
import { afterCard, afterSentence, type SavedFire } from "./fire.ts";
import { REVIEW_PART, STORY_PART } from "./parts.ts";
import type { Redo } from "./redo.ts";

// translate goes either way: into Chinese or into English (stageItem in
// lessonItem.ts).
export const STAGES = ["flash", "fill", "order", "translate"] as const;
export type Stage = (typeof STAGES)[number];

// partial: "Hard" on a flashcard, "Close" on a translation.
export type Outcome = "correct" | "partial" | "miss";

export type WordRun = {
  id: string;
  stage: number; // index into STAGES
  returnTo?: number; // the stage missed, after its flashcard
  credit: number; // toward the next stage: correct 2, partial 1
  shown: number; // exercises so far
  tries?: number; // of those, in this part
  stuck?: true; // used up all of a part's tries once
  last: number; // turn it was last shown on, -1 = never
  misses: number;
  // Of those, on translate. Missing on runs saved before these existed.
  translateMisses?: number;
  translateOff?: boolean; // translate skipped, missed or only close
  isNew?: boolean; // missed its first flashcard; until it leaves fill-in
  lapsed: boolean; // already sent back to flashcard review this run
  state: "active" | "done" | "aside"; // aside: not finished when the parts with exercises were
  used: string[]; // sentence ids, oldest first
  // Sentences from earlier times through this lesson, oldest first.
  seen?: string[];
  // The sentence just missed, to be tried again. Only once: missing it again
  // moves on to others.
  retry?: string;
  // The sentence last missed, until one is right: the next keeps its meaning of the word.
  missed?: string;
};

// reviews, cards: sentences and flashcards on other words mixed in
// (mixedReview.ts). checks: tone, sound and meaning (checks.ts). They don't take
// a turn. part: from 0. All missing on runs saved before they existed.
export type Run = {
  turn: number;
  fire?: SavedFire;
  words: WordRun[];
  reviews?: { id: string; turn: number }[];
  cards?: { id: string; turn: number }[];
  checks?: Check[]; // done
  back?: { id: string; meaning: string; shown: string; asked?: number | true; used?: string[] }; // extras.ts
  grammar?: string; // its question asked
  redo?: Redo[]; // redo.ts
  redone?: number;
  part?: number;
  plan?: number; // how many parts it was begun with; missing for three (parts.ts)
  partFour?: PartFour;
  firstPass?: number; // first looks left, before the opening repeats
  opening?: string[]; // remaining flashcards before sentences
};

export type PartFour = { left: string[]; done: number }; // its flashcards (partFour.ts)

export type Available = (wordId: string, stage: Stage) => boolean;

export const MAX_TRIES = 8; // per word in each part, so a lesson always ends
const SPACING = 2; // other exercises between two showings of a word

// The stage words climb to in each part with exercises. The other two have none.
const PART_ENDS = [STAGES.indexOf("order"), STAGES.indexOf("translate"), STAGES.length];
export const PARTS = STORY_PART + 1;

const partOf = (run: Run) => run.part ?? 0;
const partEnd = (run: Run) => PART_ENDS[partOf(run)] ?? 0;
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
    plan: PARTS,
    checks: [],
    words: wordIds.map((id) => ({
      id,
      stage: 0,
      credit: 0,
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
// words move up roughly together, skipping words shown too recently. A word
// that has used up its tries rests until the next part.
export function nextWord(run: Run): WordRun | null {
  const left = run.words.filter(
    (w) => w.state === "active" && w.stage < partEnd(run) && (w.tries ?? 0) < MAX_TRIES,
  );
  const gap = Math.min(SPACING, left.length - 1);
  const ready = left.filter((w) => w.last < 0 || w.last < run.turn - gap);
  if (ready.length === 0) return null;
  return ready.reduce((a, b) =>
    b.stage < a.stage || (b.stage === a.stage && b.last < a.last) ? b : a,
  );
}

// Only the story is left.
export const atStory = (run: Run): boolean => partOf(run) >= STORY_PART;

// At the stop after a part with exercises.
export const atStop = (run: Run): boolean =>
  partOf(run) < REVIEW_PART && !run.opening?.length && !run.redo?.length && !nextWord(run);

// Words through the current part.
export function wordsThrough(run: Run): number {
  return run.words.filter((w) => w.state !== "active" || w.stage >= partEnd(run)).length;
}

// The part to do now, from 1. At the stop between two parts, the next one.
export function partNumber(run: Run): number {
  return partOf(run) + (atStop(run) ? 2 : 1);
}

export function startNextPart(run: Run): Run {
  const part = partOf(run) + 1;
  return {
    ...run,
    part,
    redo: undefined,
    words: run.words.map(({ returnTo, ...w }) => ({
      ...w,
      stage: returnTo ?? w.stage, // the part opens with its flashcard
      tries: 0,
      state: part >= REVIEW_PART && w.state === "active" ? "aside" : w.state,
    })),
  };
}

function stageAbove(w: WordRun, available: Available): number {
  let s = w.stage + 1;
  while (s < STAGES.length && !available(w.id, STAGES[s])) s++;
  return s;
}

function climb(w: WordRun, available: Available): WordRun {
  const back = w.returnTo;
  const stage = back && available(w.id, STAGES[back]) ? back : stageAbove(w, available);
  return {
    ...w,
    stage,
    returnTo: undefined,
    credit: 0,
    isNew: w.isNew && w.stage === 0,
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
    return {
      ...w,
      stage: 0,
      returnTo: w.stage || w.returnTo,
      credit: 0,
      misses: w.misses + 1,
      isNew: w.isNew && w.stage === 0,
    };
  }
  if (outcome === "partial" && w.stage > 0) return { ...w, credit: 0 };
  const credit = w.credit + CREDIT[outcome];
  const need = newFill && another ? 4 : 2;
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
  const tries = (w.tries ?? 0) + 1;
  const stuck = n.state === "active" && n.stage < partEnd(run) && tries >= MAX_TRIES;
  const { sentenceId } = result;
  return replace(
    {
      ...run,
      fire:
        STAGES[w.stage] === "flash"
          ? afterCard(run.fire, result.outcome, w.shown === 0)
          : afterSentence(run.fire, result.outcome),
    },
    {
      ...n,
      shown: w.shown + 1,
      tries,
      ...(stuck ? { stuck } : {}),
      last: run.turn,
      lapsed: w.lapsed || !!result.lapsed,
      translateOff: w.translateOff || translateOff,
      translateMisses: (w.translateMisses ?? 0) + (translateOff ? n.misses - w.misses : 0),
      used: sentenceId
        ? [...w.used.filter((id) => id !== sentenceId), sentenceId]
        : w.used,
      retry: !sentenceId
        ? w.retry
        : result.outcome === "miss" && w.retry !== sentenceId
          ? sentenceId
          : undefined,
      missed: !sentenceId ? w.missed : result.outcome === "miss" ? sentenceId : undefined,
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

// How far a word is through the current part, from 0 to 1. Its opening card is as
// much as an exercise.
function throughPart(run: Run, w: WordRun): number {
  const from = PART_ENDS[partOf(run) - 1] ?? 0;
  const done = w.state === "active" ? Math.max(0, (w.returnTo ?? w.stage) - from) : partEnd(run) - from;
  if (partOf(run) === 0) return Math.min(1, done / partEnd(run));
  const card = run.opening?.includes(w.id) ? 0 : 1;
  return (card + Math.min(done, partEnd(run) - from)) / (1 + partEnd(run) - from);
}

// 0–1 for the progress bar, a fifth for each part. Goes down when a word drops
// back, but never into the part before.
export function progressOf(run: Run): number {
  const { partFour } = run;
  const through = partFour
    ? partFour.done / (partFour.done + partFour.left.length + 1) // 1: the game
    : partOf(run) < REVIEW_PART
      ? run.words.reduce((n, w) => n + throughPart(run, w), 0) / (run.words.length || 1)
      : 0;
  return (Math.min(partOf(run), STORY_PART) + (atStory(run) ? 0 : through)) / PARTS;
}
