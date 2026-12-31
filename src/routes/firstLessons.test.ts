// A new learner going through the set first lessons, on the real sentences.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { collapseRepeats } from "../data/duplicateWords.ts";
import { normalizeProgressRow } from "../data/normalizeProgressRow.ts";
import type { ProgressRow, Vocab } from "../data/types.ts";
import type { BuildCtx } from "../sentence-practice/buildItems.ts";
import { seeded } from "../sentence-practice/rng.ts";
import { unknownCount } from "../sentences/rank.ts";
import type { Sentence } from "../sentences/types.ts";
import { lessonItem } from "./lessonItem.ts";

const read = (f: string) => JSON.parse(readFileSync(`data/${f}.json`, "utf8"));
const { vocab } = collapseRepeats(read("vocab") as Vocab[]);
const lessons: { name: string; words: string[] }[] = read("first-lessons");
const easy: Sentence[] = read("sentences-first").sentences;
const sentences: Sentence[] = [
  ...read("sentence-corpus").sentences, ...read("sentences-tatoeba").sentences,
  ...read("sentences-wiktionary").sentences, ...read("sentences-adapted").sentences, ...read("sentences-more").sentences, ...easy,
];
const byWord = new Map<string, Sentence[]>();
for (const s of sentences)
  for (const t of new Set(s.tok)) {
    const list = byWord.get(t);
    if (list) list.push(s);
    else byWord.set(t, [s]);
  }
const vocabByHeadword = new Map(vocab.map((v) => [v.simplified, v]));

it("the easy sentences have only words of the first lessons", () => {
  const listed = new Set(lessons.flatMap((l) => l.words));
  for (const s of easy) {
    expect(s.tok.filter((t) => !listed.has(t)), s.zh).toEqual([]);
    expect(s.tok.join("")).toBe(s.zh.replace(/[^\p{Script=Han}]/gu, ""));
  }
  expect(new Set(sentences.map((s) => s.id)).size).toBe(sentences.length);
});

it("sentences rarely have a new word, and choices hardly ever", () => {
  const progress: Record<string, ProgressRow> = {};
  const unknown: number[] = [];
  let choices = 0;
  let strange = 0;
  for (const { words } of lessons) {
    const peers = words.map((w) => vocabByHeadword.get(w)!);
    for (const { id } of peers) progress[id] = normalizeProgressRow({ id, status: "learning" });
    const ctx: BuildCtx = {
      corpus: { byWord, byId: new Map(sentences.map((s) => [s.id, s])) },
      vocab, vocabById: new Map(vocab.map((v) => [v.id, v])), vocabByHeadword, progress, rng: seeded(5),
    };
    for (const v of peers) {
      const used: string[] = [];
      for (const type of ["fill", "order", "translate"] as const) {
        const item = lessonItem(ctx, { id: v.id, used }, type, peers);
        if (!item) continue;
        used.push(item.sentenceId);
        const s = ctx.corpus.byId.get(item.sentenceId)!;
        unknown.push(unknownCount(s, v.simplified, progress, vocabByHeadword));
        const offered = item.choices ?? item.tiles?.map((t) => t.text) ?? [];
        for (const c of offered.filter((c) => !s.tok.includes(c))) {
          choices++;
          const p = vocabByHeadword.get(c);
          if (!p || !progress[p.id]) strange++;
        }
      }
    }
  }
  const share = unknown.filter((n) => n === 0).length / unknown.length;
  expect(share).toBeGreaterThan(0.8);
  expect(strange / choices).toBeLessThan(0.05);
});
