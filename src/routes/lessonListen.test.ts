// On the real vocabulary, sentences and questions.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { startRun, type WordRun } from "../lesson/engine.ts";
import { themedLessons } from "../lesson/themes.ts";
import { byReply } from "../replies/questionStore.ts";
import { learnOrder } from "../review/queries.ts";
import { markLearned } from "../review/sm2.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { seeded } from "../sentence-practice/rng.ts";
import { hasRecording } from "../sentences/recording.ts";
import type { Sentence } from "../sentences/types.ts";
import { lessonStageItem, replyPlan } from "./lessonReply.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
const vocab: Vocab[] = read("vocab");
const questions = byReply(read("reply-questions").questions);
const sentences: Sentence[] = ["sentence-corpus", "sentences-tatoeba"].flatMap((f) => read(f).sentences);
const byWord = new Map<string, Sentence[]>();
for (const s of sentences) for (const t of new Set(s.tok)) byWord.set(t, [...(byWord.get(t) ?? []), s]);
const lessons = themedLessons(learnOrder(vocab), 200);
const LESSON = 180; // with the ones before it learned
const progress: Record<string, ProgressRow> = {};
for (const id of lessons.slice(0, LESSON).flat()) progress[id] = markLearned(null, id);
const ctx: BuildCtx = {
  corpus: { byWord, byId: new Map(sentences.map((s) => [s.id, s])) },
  vocab,
  vocabById: new Map(vocab.map((v) => [v.id, v])),
  vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
  progress,
  rng: seeded(5),
};
const run = startRun(lessons[LESSON]);
const peers = run.words.map((w) => ctx.vocabById.get(w.id)!);
const plan = replyPlan(ctx, run, questions);
const item = (word: WordRun, stage: "fill" | "order", from = ctx, canListen = true) =>
  lessonStageItem(from, run, word, stage, questions, peers, canListen)!;
const others = run.words.filter((w) => !plan.has(w.id));

it("words without a reply are built from a recording not come across before", () => {
  expect(others.length).toBeGreaterThan(0);
  for (const word of others) {
    const fill = item(word, "fill");
    const heard = item({ ...word, used: [fill.sentenceId] }, "order");
    expect(heard.type, heard.word).toBe("listen");
    expect(hasRecording(heard.sentenceId)).toBe(true);
    expect(heard.sentenceId).not.toBe(fill.sentenceId);
  }
  for (const id of plan.keys()) expect(item(run.words.find((w) => w.id === id)!, "order").question).toBeDefined();
});

it("a missed one is heard once more, and is shown in English when the learner can't listen", () => {
  const [word] = others;
  const retry = item(word, "order").sentenceId;
  const missed = { ...word, used: [retry], retry };
  expect(item(missed, "order")).toMatchObject({ type: "listen", sentenceId: retry });
  expect(item(missed, "order", ctx, false)).toMatchObject({ type: "order", sentenceId: retry });
});

it("without a recording it is word order as before", () => {
  const [word] = others;
  const text = ctx.vocabById.get(word.id)!.simplified;
  const silent = byWord.get(text)!.map((s) => ({ ...s, id: `tat-x${s.id}` }));
  const from = {
    ...ctx,
    corpus: { byWord: new Map([[text, silent]]), byId: new Map(silent.map((s) => [s.id, s])) },
  };
  expect(item(word, "order", from).type).toBe("order");
});
