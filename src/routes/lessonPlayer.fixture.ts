// For tests: a learner who goes through the parts with exercises of a lesson, on the real words and
// sentences, answering as told. It asks for things in the order LessonSession does.

import { readFileSync } from "node:fs";
import type { Progress, Vocab } from "../data/types.ts";
import { atStory, grade, nextWord, skipStage, STAGES, startRun, type Outcome, type Run } from "../lesson/engine.ts";
import { addCard, addReview, cardDue, reviewDue } from "../lesson/mixedReview.ts";
import { gradeOpening, openingWord } from "../lesson/opening.ts";
import { toNextPart } from "../lesson/partFour.ts";
import { missed, redone, redoNow, type Redo } from "../lesson/redo.ts";
import { applyExtraRating, reviewTomorrow, scheduleRating } from "../lesson/schedule.ts";
import { byReply, type ReplyQuestion } from "../replies/questionStore.ts";
import { applyRating, dueByTomorrow } from "../review/sm2.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import type { Item } from "../sentence-practice/types.ts";
import type { Sentence } from "../sentences/types.ts";
import type { WordMeaning } from "../word-card/useWordMeanings.ts";
import { afterSentenceAnswer, availableIn } from "./lessonAnswer.ts";
import { lessonRedo } from "./lessonRedo.ts";
import { lessonStageItem } from "./lessonReply.ts";
import { lessonCard, lessonReviewItem } from "./lessonReviewItem.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
export const vocab: Vocab[] = read("vocab");
const questions = byReply(read("reply-questions").questions as ReplyQuestion[]);
export const meanings: Record<string, WordMeaning[]> = read("word-meanings");
const sentences: Sentence[] = ["sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted", "sentences-first", "sentences-more"]
  .flatMap((f) => read(f).sentences);
const byWord = new Map<string, Sentence[]>();
for (const s of sentences) for (const t of new Set(s.tok)) byWord.set(t, [...(byWord.get(t) ?? []), s]);
const fixed = {
  corpus: { byWord, byId: new Map(sentences.map((s) => [s.id, s])) },
  vocab,
  vocabById: new Map(vocab.map((v) => [v.id, v])),
  vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
  meanings: (w: string) => meanings[w] ?? [],
};
export const contextOf = (progress: Progress, rng: () => number): BuildCtx => ({ ...fixed, progress, rng });

// own: one of the lesson's words, in its own exercise. redo: asked again.
export type Step = { part: number; kind: "card" | Item["type"]; id: string; sentence?: string; outcome: Outcome; own: boolean; redo?: true };
export type Answer = (step: Omit<Step, "outcome">, before: Step[]) => Outcome;

const MOST = 400; // steps; more is a lesson that doesn't end

export function playLesson(ids: string[], before: Progress, rng: () => number, answer: Answer, now = new Date()) {
  const progress = { ...before };
  const ctx = contextOf(progress, rng);
  const peers = ids.map((id) => ctx.vocabById.get(id)!);
  const steps: Step[] = [];
  let run: Run = startRun(ids);

  const ask = (step: Omit<Step, "outcome">): Outcome => {
    if (steps.length >= MOST) throw new Error("the lesson doesn't end");
    const outcome = answer(step, steps);
    steps.push({ ...step, outcome });
    return outcome;
  };
  const tomorrow = (id: string, outcome: Outcome) => {
    if (progress[id] && reviewTomorrow(run.words.find((w) => w.id === id)!, outcome)) progress[id] = dueByTomorrow(progress[id], now);
  };

  const again = (redo: Redo) => {
    const from = { data: {} as never, grammar: {} as never, pairs: [], questions, canListen: true };
    const shown = lessonRedo(ctx, { ...run, redo: [redo] }, from)?.show;
    if (!shown || !("id" in redo)) throw new Error(`can't be asked again: ${JSON.stringify(redo)}`);
    const sentence = "sentence" in shown ? shown.sentence.sentenceId : undefined;
    const kind = "sentence" in shown ? shown.sentence.type : "card";
    const own = ids.includes(redo.id);
    const outcome = ask({ part: run.part ?? 0, kind, id: redo.id, sentence, own, redo: true });
    run = redone(run, redo, outcome === "correct" ? "right" : "wrong");
    if (redo.kind === "sentence" && outcome !== "correct" && own) tomorrow(redo.id, "miss");
  };

  while (!atStory(run) && !run.partFour) {
    const part = run.part ?? 0;
    const redo = redoNow(run)[0];
    if (redo) {
      again(redo);
      continue;
    }
    const opening = openingWord(run);
    const word = opening ?? nextWord(run);
    if (!word) {
      run = toNextPart(run, vocab, progress, rng);
      continue;
    }
    if (!opening && cardDue(run)) {
      const card = lessonCard(ctx, run, peers);
      if (card) {
        const { id } = card;
        const outcome = ask({ part, kind: "card", id, own: false });
        run = addCard(run, id, outcome);
        if (outcome === "miss") run = missed(run, { kind: "card", id });
        progress[id] = applyExtraRating(progress[id], id, outcome === "miss" ? "again" : "good");
        continue;
      }
    }
    if (!opening && reviewDue(run)) {
      const item = lessonReviewItem(ctx, run, peers);
      if (item) {
        const { wordId: id, sentenceId: sentence, type } = item;
        const outcome = ask({ part, kind: type, id, sentence, own: false });
        run = addReview(run, id, outcome);
        if (outcome !== "correct") run = missed(run, { kind: "sentence", id, sentence, type });
        continue;
      }
    }
    const { id } = word;
    const stage = opening ? "flash" : STAGES[word.stage];
    if (stage === "flash") {
      const outcome = ask({ part, kind: "card", id, own: true });
      const rating = outcome === "miss" ? "again" : outcome === "partial" ? "hard" : "good";
      const write = scheduleRating(word, progress[id] ?? null, outcome, rating, now);
      if (write) progress[id] = applyRating(progress[id] ?? null, id, write, now);
      run = opening ? gradeOpening(run, rating) : grade(run, { outcome, lapsed: write === "again" }, availableIn(ctx));
      tomorrow(id, outcome);
      continue;
    }
    const item = lessonStageItem(ctx, run, word, stage, questions, peers);
    if (!item) {
      run = skipStage(run, availableIn(ctx));
      continue;
    }
    const { type, sentenceId } = item;
    const outcome = ask({ part, kind: type, id, sentence: sentenceId, own: true });
    run = afterSentenceAnswer(ctx, run, word, outcome, { sentenceId, type, reply: !!item.question, others: [] });
    tomorrow(id, outcome);
  }
  return { run, steps, progress };
}
