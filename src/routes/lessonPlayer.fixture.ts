// For tests: a learner who goes through the parts with exercises of a lesson, on the real words and
// sentences, answering as told. It asks for things in the order LessonSession does.

import { readFileSync } from "node:fs";
import type { Progress, ProgressRow, Vocab } from "../data/types.ts";
import { atStory, grade, nextWord, skipStage, STAGES, startRun, type Outcome, type Run } from "../lesson/engine.ts";
import { addCard, addReview, cardDue, reviewDue } from "../lesson/mixedReview.ts";
import { gradeOpening, isRecall, openingWord } from "../lesson/opening.ts";
import { cardDone, toNextPart } from "../lesson/partFour.ts";
import { missed, redone, redoNow, type Redo } from "../lesson/redo.ts";
import { applyExtraRating, reviewTomorrow, scheduleRating } from "../lesson/schedule.ts";
import { byReply, type ReplyQuestion } from "../replies/questionStore.ts";
import { isHard } from "../past-words/order.ts";
import { readRows, withAnswer, type WordAnswer } from "../past-words/store.ts";
import { applyRating, createInitial, dueByTomorrow } from "../review/sm2.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import type { Item } from "../sentence-practice/types.ts";
import type { Sentence } from "../sentences/types.ts";
import type { WordMeaning } from "../word-card/useWordMeanings.ts";
import { afterSentenceAnswer, availableIn } from "./lessonAnswer.ts";
import { answersIn, isFirstAsk, readIn, withWaiting } from "./lessonPast.ts";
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

// Part 4, up to its game, is played too if asked for.
const MOST = 400; // steps; more is a lesson that doesn't end

export function playLesson(ids: string[], before: Progress, rng: () => number, answer: Answer, now = new Date(), { partFour = false } = {}) {
  const progress = { ...before };
  let ctx = contextOf(progress, rng);
  const at = now.getTime();
  const read = new Map<string, number>();
  const saveReads = () => {
    for (const row of readRows(read, (id) => progress[id])) progress[row.id] = row;
    read.clear();
  };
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

  const rate = (id: string, row: ProgressRow, right: boolean, again = false) => {
    progress[id] = withAnswer(progress[id], row, right, { again, now: at });
  };
  // Of two blanks only the word's own can be wrong here.
  const sentence = (item: Item, outcome: Outcome, first = true) => {
    const { tok } = ctx.corpus.byId.get(item.sentenceId)!;
    const filled = (item.blanks ?? []).map((i) => (tok[i] === item.word && outcome === "miss" ? "" : tok[i])).join("|");
    const answers: WordAnswer[] = answersIn(ctx, item, tok, outcome === "miss" ? "wrong" : "correct", filled);
    for (const { id, right } of first ? answers : answers.slice(1)) if (progress[id]) rate(id, progress[id], right);
    for (const id of readIn(ctx, item, tok, new Set())) read.set(id, at);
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

  while (!atStory(run) || openingWord(run)) {
    ctx = withWaiting(contextOf(progress, rng), at);
    if (run.partFour && !atStory(run)) {
      const [id] = run.partFour.left;
      if (!partFour || !id) break;
      const outcome = ask({ part: 3, kind: "card", id, own: false });
      rate(id, applyExtraRating(progress[id], id, outcome === "miss" ? "again" : "good"), outcome !== "miss");
      run = cardDone(run, id, outcome);
      continue;
    }
    const part = run.part ?? 0;
    const redo = redoNow(run)[0];
    if (redo) {
      again(redo);
      continue;
    }
    const opening = openingWord(run);
    const word = opening ?? nextWord(run);
    if (!word) {
      saveReads();
      run = toNextPart(run, vocab, progress, rng);
      continue;
    }
    if (!opening && cardDue(run)) {
      const card = lessonCard(ctx, run, peers);
      if (card) {
        const { id } = card;
        const outcome = ask({ part, kind: "card", id, own: false });
        run = addCard(run, id, outcome, isHard(progress[id]));
        if (outcome === "miss") run = missed(run, { kind: "card", id });
        rate(id, applyExtraRating(progress[id], id, outcome === "miss" ? "again" : "good"), outcome !== "miss");
        continue;
      }
    }
    if (!opening && reviewDue(run)) {
      const item = lessonReviewItem(ctx, run, peers);
      if (item) {
        const { wordId: id, sentenceId, type } = item;
        const outcome = ask({ part, kind: type, id, sentence: sentenceId, own: false });
        run = addReview(run, id, outcome, isHard(progress[id]));
        sentence(item, outcome);
        if (outcome !== "correct") run = missed(run, { kind: "sentence", id, sentence: sentenceId, type });
        continue;
      }
    }
    const { id } = word;
    const stage = opening ? "flash" : STAGES[word.stage];
    if (stage === "flash") {
      const outcome = ask({ part, kind: "card", id, own: true });
      const rating = outcome === "miss" ? "again" : outcome === "partial" ? "hard" : "good";
      const write = isRecall(run) ? null : scheduleRating(word, progress[id] ?? null, outcome, rating, now);
      const row = write ? applyRating(progress[id] ?? null, id, write, now) : (progress[id] ?? createInitial(id));
      rate(id, row, outcome !== "miss", !isFirstAsk(run, word));
      const recall = isRecall(run);
      run = opening ? gradeOpening(run, rating) : grade(run, { outcome, lapsed: write === "again" }, availableIn(ctx));
      if (!recall) tomorrow(id, outcome);
      continue;
    }
    const item = lessonStageItem(ctx, run, word, stage, questions, peers);
    if (!item) {
      run = skipStage(run, availableIn(ctx));
      continue;
    }
    const { type, sentenceId } = item;
    const outcome = ask({ part, kind: type, id, sentence: sentenceId, own: true });
    sentence(item, outcome, isFirstAsk(run, word));
    run = afterSentenceAnswer(ctx, run, word, outcome, { sentenceId, type, reply: !!item.question, others: [] });
    tomorrow(id, outcome);
  }
  saveReads();
  return { run, steps, progress };
}
