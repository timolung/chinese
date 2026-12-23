// Lesson progression, as a pure reducer. Each word climbs flashcard →
// fill-in → build the sentence → translate on its own: right answers move
// it up, misses move it back a stage that then has to be re-earned.
// Knows nothing about sentences; the caller says which stages a word has.

export const STAGES = ["flash", "fill", "order", "translate"] as const;
export type Stage = (typeof STAGES)[number];

// partial: "Hard" on a flashcard, "Close" on a translation.
export type Outcome = "correct" | "partial" | "miss";

export type WordRun = {
  id: string;
  stage: number; // index into STAGES
  credit: number; // toward the next stage: correct 2, partial 1
  // Stage lost to a miss. Until the word is back there, each stage needs
  // two correct answers. 0 = nothing to re-earn.
  recoverTo: number;
  shown: number; // exercises so far
  last: number; // turn it was last shown on, -1 = never
  misses: number;
  // Of those, on translate. Missing on runs saved before these existed.
  translateMisses?: number;
  translateOff?: boolean; // translate skipped, missed or only close
  lapsed: boolean; // already sent back to flashcard review this run
  state: "active" | "done" | "aside"; // aside: hit MAX_EXERCISES
  used: string[]; // sentence ids, oldest first
};

export type Run = { turn: number; words: WordRun[] };

export type Available = (wordId: string, stage: Stage) => boolean;

export const MAX_EXERCISES = 10; // per word, so a lesson always ends
const SPACING = 2; // other exercises between two showings of a word
const CREDIT = { correct: 2, partial: 1, miss: 0 };

export function startRun(wordIds: string[]): Run {
  return {
    turn: 0,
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
    })),
  };
}

// The word to practise now; null when every word is done or set aside.
// Lowest stage first, so words move up roughly together, skipping words
// shown too recently.
export function nextWord(run: Run): WordRun | null {
  const active = run.words.filter((w) => w.state === "active");
  if (active.length === 0) return null;
  const gap = Math.min(SPACING, active.length - 1);
  return active
    .filter((w) => w.last < 0 || w.last < run.turn - gap)
    .reduce((a, b) =>
      b.stage < a.stage || (b.stage === a.stage && b.last < a.last) ? b : a,
    );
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
    recoverTo: stage >= w.recoverTo ? 0 : w.recoverTo,
    state: stage >= STAGES.length ? "done" : w.state,
  };
}

function applyOutcome(w: WordRun, outcome: Outcome, available: Available): WordRun {
  if (outcome === "miss") {
    // The first flashcard introduces the word; not knowing it is expected.
    if (w.shown === 0) return { ...w, credit: 0 };
    return {
      ...w,
      stage: stageBelow(w, available),
      credit: 0,
      recoverTo: Math.max(w.recoverTo, w.stage, 1),
      misses: w.misses + 1,
    };
  }
  const credit = w.credit + CREDIT[outcome];
  const need = w.stage < w.recoverTo ? 4 : 2;
  return credit >= need ? climb(w, available) : { ...w, credit };
}

function replace(run: Run, next: WordRun, turn: number): Run {
  return { turn, words: run.words.map((w) => (w.id === next.id ? next : w)) };
}

// Apply the current exercise's outcome and move on.
export function grade(
  run: Run,
  result: { outcome: Outcome; sentenceId?: string; lapsed?: boolean },
  available: Available,
): Run {
  const w = nextWord(run);
  if (!w) return run;
  const n = applyOutcome(w, result.outcome, available);
  const translateOff = STAGES[w.stage] === "translate" && result.outcome !== "correct";
  const shown = w.shown + 1;
  const { sentenceId } = result;
  return replace(
    run,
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
