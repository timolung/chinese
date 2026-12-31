import { describe, expect, it } from "vitest";
import rare from "../../data/rare-readings.json";
import sets from "../../data/similar-words.json";
import vocabJson from "../../data/vocab.json";
import corpusFile from "../../data/sentence-corpus.json";
import tatoebaFile from "../../data/sentences-tatoeba.json";
import meanings from "../../data/word-meanings.json";
import readings from "../../data/word-readings.json";
import type { Progress, Vocab } from "../data/types.ts";
import { addCheck } from "../lesson/checks.ts";
import type { Sentence } from "../sentences/types.ts";
import { taughtMeanings } from "../word-card/taughtMeanings.ts";
import { STAGES, startRun, type Run } from "../lesson/engine.ts";
import { themedLessons } from "../lesson/themes.ts";
import type { Data } from "../select-all/rounds.ts";
import { lessonCheck } from "./lessonCheck.ts";

const vocab = vocabJson as Vocab[];
const byId = new Map(vocab.map((v) => [v.id, v]));
const data = { readings, rare, sets, meanings } as unknown as Data;
const find = (w: string) => vocab.find((v) => v.simplified === w)!;

// A lesson on one word, now at this stage.
function at(word: string, stage: number, checks: Run["checks"] = []): Run {
  const run = startRun([find(word).id]);
  const state = stage === STAGES.length ? "done" : "active";
  return { ...run, part: Math.max(0, stage - 2), checks, words: run.words.map((w) => ({ ...w, stage, state })) };
}
const known = (...words: string[]): Progress =>
  Object.fromEntries(words.map((w) => [find(w).id, { id: find(w).id, status: "learning" }])) as unknown as Progress;
const check = (run: Run, progress: Progress = {}) => lessonCheck(run, vocab, byId, progress, data);

describe("lessonCheck", () => {
  it("asks for the tone of each syllable after fill-in", () => {
    expect(check(at("认识", 1))).toBeNull();
    expect(check(at("认识", 2))).toMatchObject({ round: null, syllables: ["rèn", "shi"] });
  });

  it("asks for every reading instead when there are more", () => {
    expect(check(at("还", 2))).toMatchObject({ check: { kind: "tone" }, round: { kind: "reading", target: "还" } });
  });

  it("asks what a word means in a sentence when it has several meanings", () => {
    const progress = known(...vocab.filter((v) => v.hsk_level <= 3).map((v) => v.simplified));
    const sentences = [...corpusFile.sentences, ...tatoebaFile.sentences] as Sentence[];
    const ctx = {
      corpus: { byId: new Map(sentences.map((s) => [s.id, s])), byWord: new Map() },
      vocab,
      vocabById: byId,
      vocabByHeadword: new Map(vocab.map((v) => [v.simplified, v])),
      progress,
      rng: Math.random,
      meanings: (w: string) => taughtMeanings(data.meanings[w], 2),
    };
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const { check: due, ...asked } = lessonCheck(at("花", 2), vocab, byId, progress, data, Math.random, ctx)!;
      expect(due.kind).toBe("tone");
      if (asked.round || !asked.meaning) throw new Error("not a meaning");
      const { sentence, right, choices } = asked.meaning;
      seen.add(right);
      expect(data.meanings["花"].find((m) => m.en[0] === right)!.s).toContain(sentence.id);
      expect(choices).toHaveLength(4);
      expect(choices).toEqual(expect.arrayContaining(["flower", "to spend (money or time)"]));
    }
    expect(seen.size).toBe(2);
  });

  it("asks for other words only when known ones fit", () => {
    const tone = [{ id: find("是").id, kind: "tone" as const }];
    expect(check(at("是", 3, tone))).toBeNull();
    const progress = known("十", "书", "买", "吃");
    const found = check(at("是", 3, tone), progress);
    expect(found).toMatchObject({ check: { kind: "sound" }, round: { target: "shi" } });
    const shown = found!.round!.tiles.map((t) => t.main);
    for (const w of shown) expect(["是", "十", "书", "买", "吃"]).toContain(w);
  });

  it("only ever shows words that are known, being learned or in the lesson", () => {
    const met = vocab.filter((v) => v.hsk_level <= 2);
    const progress = Object.fromEntries([
      ...met.map((v, i) => [v.id, { id: v.id, status: i % 2 ? "learned" : "learning" }]),
      // Starred or opened, but not studied: must not turn up.
      ...vocab.filter((v) => v.hsk_level > 3).map((v) => [v.id, { id: v.id, status: "new", starred: true }]),
    ]) as unknown as Progress;
    const kinds = { sound: 0, reading: 0, meaning: 0 };
    for (const ids of themedLessons(vocab.filter((v) => v.hsk_level >= 3 && v.hsk_level <= 6), 40)) {
      const allowed = new Set([...met, ...ids.map((id) => byId.get(id)!)].map((v) => v.simplified));
      const start = startRun(ids);
      let run: Run = { ...start, words: start.words.map((w) => ({ ...w, state: "done" as const })) };
      for (let part = 0; part < 3; part++)
      for (let c = check((run = { ...run, part }), progress); c; c = check(run, progress)) {
        run = addCheck(run, c.check, true);
        expect(ids).toContain(c.check.id);
        if (!c.round) continue;
        kinds[c.round.kind]++;
        expect(ids).toContain(c.round.word.id);
        if (c.round.kind !== "reading")
          for (const t of c.round.tiles) expect(allowed, `${c.round.target}: ${t.main}`).toContain(t.main);
      }
    }
    for (const n of Object.values(kinds)) expect(n).toBeGreaterThan(0);
  });
});
