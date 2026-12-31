// On the real vocabulary, sentences and questions.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { startRun, type Run } from "../lesson/engine.ts";
import { themedLessons } from "../lesson/themes.ts";
import { byReply, type ReplyQuestion } from "../replies/questionStore.ts";
import { learnOrder } from "../review/queries.ts";
import { markLearned } from "../review/sm2.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { seeded } from "../sentence-practice/rng.ts";
import type { Sentence } from "../sentences/types.ts";
import { lessonRedo } from "./lessonRedo.ts";
import { replyPlan } from "./lessonReply.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
const vocab: Vocab[] = read("vocab");
const list: ReplyQuestion[] = read("reply-questions").questions;
const questions = byReply(list);
const sentences: Sentence[] = ["sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted", "sentences-first", "sentences-more"]
  .flatMap((f) => read(f).sentences);
const byWord = new Map<string, Sentence[]>();
for (const s of sentences) for (const t of new Set(s.tok)) byWord.set(t, [...(byWord.get(t) ?? []), s]);
const byId = new Map(sentences.map((s) => [s.id, s]));
const levels = new Map<string, number>();
for (const v of vocab) levels.set(v.simplified, Math.min(v.hsk_level, levels.get(v.simplified) ?? 9));

const lessons = themedLessons(learnOrder(vocab), 60);
const LESSON = 40; // with the ones before it learned
const progress: Record<string, ProgressRow> = {};
for (const id of lessons.slice(0, LESSON).flat()) progress[id] = markLearned(null, id);
const ctx: BuildCtx = {
  corpus: { byWord, byId },
  vocab,
  vocabById: new Map(vocab.map((v) => [v.id, v])),
  vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
  progress,
  rng: seeded(5),
};
const run = startRun(lessons[LESSON]);
const plan = replyPlan(ctx, run, questions);
const [id, kept] = [...plan][0];

const from = {
  data: { readings: {}, rare: {}, sets: [], meanings: {} } as never,
  grammar: {} as never,
  pairs: [],
  questions,
  canListen: true,
};
const ended: Run = { ...run, words: run.words.map((w) => ({ ...w, stage: 4, state: "done" })) };
const again = (redo: object, canListen = true) =>
  lessonRedo(ctx, { ...ended, redo: [{ kind: "sentence", id, sentence: kept[0], ...redo } as never] }, { ...from, canListen })?.show;

it("asks a missed sentence again as it was: a reply, or the same exercise", () => {
  expect(again({ type: "order", reply: true })).toMatchObject({ sentence: { sentenceId: kept[0], question: questions.get(kept[0])!.q } });
  expect(again({ type: "fill" })).toMatchObject({ sentence: { sentenceId: kept[0], type: "fill" } });
});

it("shows a heard one in English when the learner can't listen", () => {
  expect(again({ type: "listen" }, false)).toMatchObject({ sentence: { sentenceId: kept[0], type: "order" } });
});
