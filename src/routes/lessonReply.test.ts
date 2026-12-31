// On the real vocabulary, sentences and questions.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import { startRun } from "../lesson/engine.ts";
import { themedLessons } from "../lesson/themes.ts";
import { byReply, type ReplyQuestion } from "../replies/questionStore.ts";
import { learnOrder } from "../review/queries.ts";
import { markLearned } from "../review/sm2.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { seeded } from "../sentence-practice/rng.ts";
import type { Sentence } from "../sentences/types.ts";
import { lessonStageItem, REPLIES_PER_LESSON, replyPlan } from "./lessonReply.ts";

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
const word = run.words.find((w) => w.id === id)!;

it("every question has a sentence that fits, and wrong tiles that aren't in it", () => {
  expect(questions.size).toBe(list.length);
  for (const { for: reply, q, decoys } of list) {
    const a = byId.get(reply)!;
    expect(a, reply).toBeDefined();
    expect(a.tok.length, reply).toBeGreaterThanOrEqual(4);
    expect(a.tok.length, reply).toBeLessThanOrEqual(10);
    const syllables = q.zh.replace(/[^\p{Script=Han}]/gu, "").replace(/([哪那这点])儿(?![子女])/g, "$1"); // nǎr
    expect(q.py.split(" ").length, reply).toBe(syllables.length);
    expect(decoys.length, reply).toBeGreaterThan(0);
    expect(decoys.filter((d) => a.tok.includes(d)), reply).toEqual([]);
    expect([...q.tok, ...decoys].filter((w) => !levels.has(w)), reply).toEqual([]);
  }
});

it("a lesson has at most two replies, of different words and sentences", () => {
  expect(plan.size).toBe(REPLIES_PER_LESSON);
  const all = [...plan.values()].flat();
  expect(new Set(all).size).toBe(all.length);
});

it("takes the place of putting the sentence in order, and only that", () => {
  const item = lessonStageItem(ctx, run, word, "order", questions, [])!;
  expect(kept).toContain(item.sentenceId);
  expect(item.question).toEqual(questions.get(item.sentenceId)!.q);
  expect(item.wordId).toBe(id);
  for (const stage of ["fill", "translate"] as const)
    expect(lessonStageItem(ctx, run, word, stage, questions, [])?.question).toBeUndefined();
  const other = run.words.find((w) => !plan.has(w.id))!;
  expect(lessonStageItem(ctx, run, other, "order", questions, [])?.question).toBeUndefined();
});

it("the fill-in before it leaves its sentence alone when there are others", () => {
  for (let i = 0; i < 20; i++)
    expect(kept).not.toContain(lessonStageItem(ctx, run, word, "fill", questions, [])!.sentenceId);
});

it("a missed reply is asked again, then the word goes on to other sentences", () => {
  const retry = kept[0];
  const missed = { ...word, used: [retry], retry };
  expect(lessonStageItem(ctx, run, missed, "order", questions, [])!).toMatchObject({ sentenceId: retry, question: questions.get(retry)!.q });
  const after = lessonStageItem(ctx, run, { ...word, used: kept }, "order", questions, [])!;
  expect(after.question).toBeUndefined();
});

it("word order as before without questions, or with none the learner can read", () => {
  expect(lessonStageItem(ctx, run, word, "order", null, [])!.question).toBeUndefined();
  const tok = vocab.filter((v) => v.hsk_level === 7).slice(0, 3).map((v) => v.simplified);
  const hard = byReply(list.map((r) => ({ ...r, q: { ...r.q, tok } })));
  expect(replyPlan(ctx, run, hard).size).toBe(0);
});

it("in the first lessons a reply has only words met so far", () => {
  const first: { words: string[] }[] = read("first-lessons");
  const met: Record<string, ProgressRow> = {};
  const without: number[] = [];
  for (const [i, { words }] of first.entries()) {
    const ids = words.map((w) => ctx.vocabByHeadword.get(w)!.id);
    for (const id of ids) met[id] = markLearned(null, id);
    const known = new Set(Object.keys(met).map((id) => ctx.vocabById.get(id)!.simplified));
    const replies = [...replyPlan({ ...ctx, progress: met }, startRun(ids), questions).values()].flat();
    if (!replies.length) without.push(i + 1);
    for (const s of replies) {
      const strange = [...questions.get(s)!.q.tok, ...byId.get(s)!.tok].filter((w) => levels.has(w) && !known.has(w));
      expect(strange, s).toEqual([]);
    }
  }
  expect(without).toEqual([1, 3, 4]); // too few words yet for a sentence of four
});
