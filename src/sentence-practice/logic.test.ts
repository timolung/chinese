import { describe, expect, it } from "vitest";
import type { ProgressRow, Vocab } from "../data/types.ts";
import type { Sentence } from "../sentences/types.ts";
import { buildItems, requeueItems, type BuildCtx } from "./buildItems.ts";
import { decoyCount, pickDecoys } from "./decoys.ts";
import { pickDistractors, glossWords } from "./distractors.ts";
import {
  isCorrectOrder,
  isExactEnglish,
  isExactTranslation,
  matchedTokens,
  matchEnglish,
} from "./grading.ts";
import { pickSentence } from "./pickSentence.ts";
import { seeded } from "./rng.ts";

let n = 0;
const V = (
  simplified: string,
  english: string[],
  pos = "v",
  hsk_level: Vocab["hsk_level"] = 1,
  section = "s1",
): Vocab => ({
  id: `v${n++}`,
  simplified,
  pinyin: "",
  english,
  pos,
  hsk_level,
  section,
});
const vocab = [
  V("我", ["I; me"], "pron"),
  V("你", ["you"], "pron"),
  V("他", ["he; him"], "pron"),
  V("很", ["very"], "adv"),
  V("非常", ["very; extremely"], "adv"),
  V("都", ["all; both"], "adv"),
  V("也", ["also; too"], "adv"),
  V("高兴", ["happy; glad"], "adj"),
  V("认识", ["to know (a person)"]),
  V("知道", ["to know (a fact)"]),
  V("认为", ["to think; to believe"]),
  V("喜欢", ["to like"]),
  V("学习", ["to study"]),
  V("工作", ["to work; job"]),
];
const byHead = new Map(vocab.map((v) => [v.simplified, v]));
const byId = new Map(vocab.map((v) => [v.id, v]));
const S = (id: string, tok: string[], lvl = 1): Sentence => ({
  id,
  zh: tok.join("") + "。",
  py: "",
  en: "",
  lvl,
  tok,
  g: [],
});
const row = (status: ProgressRow["status"]) => ({ status }) as ProgressRow;
const allLearned = Object.fromEntries(vocab.map((v) => [v.id, row("learned")]));

describe("pickSentence", () => {
  it("uses only the most comprehensible candidates", () => {
    const progress = { [byHead.get("我")!.id]: row("learned") };
    const easy = S("easy", ["我", "认识"]);
    const hard = S("hard", ["他", "认识", "高兴"]);
    for (let seed = 1; seed < 20; seed++) {
      const s = pickSentence({
        candidates: [hard, easy],
        word: "认识",
        wordLevel: 1,
        type: "fill",
        progress,
        vocabByHeadword: byHead,
        rng: seeded(seed),
      });
      expect(s?.id).toBe("easy");
    }
  });

  it("respects order token limits and exclusions", () => {
    const short = S("short", ["我", "认识"]);
    const ok = S("ok", ["我", "很", "高兴", "认识", "你"]);
    const args = {
      word: "认识",
      wordLevel: 1,
      type: "order" as const,
      progress: allLearned,
      vocabByHeadword: byHead,
      rng: seeded(1),
    };
    expect(pickSentence({ ...args, candidates: [short, ok] })?.id).toBe("ok");
    expect(
      pickSentence({ ...args, candidates: [short, ok], exclude: new Set(["ok"]) }),
    ).toBeNull();
  });
});

describe("unknown-word cap", () => {
  it("rejects sentences over the type's cap", () => {
    const s = S("s", ["他", "很", "高兴", "认识", "你"]);
    const args = {
      candidates: [s],
      word: "认识",
      wordLevel: 1,
      vocabByHeadword: byHead,
      rng: seeded(1),
    };
    const oneUnknown = { ...allLearned, [byHead.get("他")!.id]: row("new") };
    expect(pickSentence({ ...args, type: "translate", progress: oneUnknown })).toBeNull();
    expect(pickSentence({ ...args, type: "order", progress: oneUnknown })?.id).toBe("s");
    expect(pickSentence({ ...args, type: "fill", progress: {} })).toBeNull();
  });
});

describe("distractors", () => {
  it("never offers gloss-overlapping words", () => {
    const target = byHead.get("非常")!;
    for (let seed = 1; seed < 30; seed++) {
      const ds = pickDistractors({
        target,
        vocab,
        k: 3,
        exclude: new Set(),
        avoidGloss: glossWords(target),
        rng: seeded(seed),
      });
      expect(ds).toHaveLength(3);
      expect(ds.map((d) => d.simplified)).not.toContain("很");
    }
  });

  it("never offers a same-POS function word", () => {
    const target = byHead.get("都")!; // adv
    for (let seed = 1; seed < 30; seed++) {
      const ds = pickDistractors({
        target,
        vocab,
        k: 3,
        exclude: new Set(),
        avoidGloss: glossWords(target),
        rng: seeded(seed),
      });
      for (const d of ds) expect(d.pos).not.toBe("adv");
    }
  });

  it("decoys avoid sentence tokens and their synonyms", () => {
    const s = S("s", ["我", "很", "高兴", "认识", "你"]);
    expect(decoyCount(5)).toBe(2);
    expect(decoyCount(12)).toBe(4);
    for (let seed = 1; seed < 30; seed++) {
      const d = pickDecoys({
        sentence: s,
        target: byHead.get("认识")!,
        vocab,
        vocabByHeadword: byHead,
        rng: seeded(seed),
      });
      expect(d.length).toBe(2);
      for (const w of d) {
        expect(s.tok).not.toContain(w);
        expect(w).not.toBe("非常");
      }
    }
  });
});

describe("grading", () => {
  it("translation exact match ignores punctuation", () => {
    expect(isExactTranslation("我很高兴。", "我很高兴")).toBe(true);
    expect(isExactTranslation("我非常高兴", "我很高兴")).toBe(false);
    expect(isExactTranslation("。", "")).toBe(false);
    expect([...matchedTokens("我非常高兴", ["我", "很", "高兴"])]).toEqual([
      "我",
      "高兴",
    ]);
  });

  it("word order accepts swapped duplicate tokens, rejects decoys", () => {
    const tok = ["你", "好", "你"];
    expect(isCorrectOrder(["你", "好", "你"], tok)).toBe(true);
    expect(isCorrectOrder(["你", "好", "也", "你"], tok)).toBe(false);
  });
});

describe("buildItems", () => {
  const sentences = [
    S("a", ["我", "很", "高兴", "认识", "你"]),
    S("b", ["他", "认识", "我"]),
    S("c", ["我", "喜欢", "学习"]),
    S("d", ["你", "也", "喜欢", "工作"]),
  ];
  const byWord = new Map<string, Sentence[]>();
  for (const s of sentences)
    for (const w of new Set(s.tok)) byWord.set(w, [...(byWord.get(w) ?? []), s]);
  const ctx = (progress: Record<string, ProgressRow>): BuildCtx => ({
    corpus: { byWord, byId: new Map(sentences.map((s) => [s.id, s])) },
    vocab,
    vocabById: byId,
    vocabByHeadword: byHead,
    progress,
    rng: seeded(7),
  });

  it("mix: fill for unlearned, order/translate for learned", () => {
    const rid = byHead.get("认识")!.id;
    const lid = byHead.get("喜欢")!.id;
    const items = buildItems(
      ctx({ ...allLearned, [rid]: row("learning") }),
      [rid, lid],
      "mix",
      10,
    );
    expect(items[0].type).toBe("fill");
    expect(items[0].choices).toHaveLength(4);
    expect(items[0].choices).toContain("认识");
    expect(["order", "translate"]).toContain(items[1].type);
  });

  it("explicit type never falls back to another type", () => {
    const rid = byHead.get("认识")!.id;
    // 认识's sentences are too long for translate only if >16 chars; force
    // a miss by making the context unknown (translate allows 0 unknown).
    const items = buildItems(ctx({ [rid]: row("learned") }), [rid], "translate", 1);
    expect(items).toHaveLength(0);
    const mix = buildItems(ctx({ [rid]: row("learned") }), [rid], "mix", 1);
    expect(mix.length).toBe(1);
  });

  it("order tiles include decoys and never the original order", () => {
    const rid = byHead.get("认识")!.id;
    const [item] = buildItems(ctx(allLearned), [rid], "order", 1);
    expect(item.type).toBe("order");
    const real = item.tiles!.filter((t) => !t.decoy).map((t) => t.text);
    expect(real.join("")).not.toBe("我很高兴认识你");
    expect(item.tiles!.some((t) => t.decoy)).toBe(true);
  });

  it("a first miss brings the sentence back, then a different one", () => {
    const c = ctx(allLearned);
    const [item] = buildItems(c, [byHead.get("认识")!.id], "fill", 1);
    const [same, other] = requeueItems(c, item);
    expect(same.sentenceId).toBe(item.sentenceId);
    expect(other.sentenceId).not.toBe(item.sentenceId);
    for (const again of [same, other]) {
      expect(again.attempt).toBe(2);
      expect(requeueItems(c, again)).toEqual([]);
    }
    // Not straight after itself.
    expect(requeueItems(c, item, { last: true })[0].sentenceId).not.toBe(item.sentenceId);
  });
});

import { chooseBlanks, gradeBlanks } from "./blanks.ts";

describe("blanks", () => {
  const long = S("long", ["我", "很", "喜欢", "学习", "认识", "你"]);
  it("short sentences get one blank", () => {
    const s = S("s", ["我", "认识", "你"]);
    for (let seed = 1; seed < 20; seed++)
      expect(
        chooseBlanks({ sentence: s, target: "认识", progress: allLearned, vocabByHeadword: byHead, rng: seeded(seed) }),
      ).toEqual([1]);
  });

  it("second blank is a known, non-target word; sorted", () => {
    let sawTwo = false;
    for (let seed = 1; seed < 40; seed++) {
      const b = chooseBlanks({ sentence: long, target: "认识", progress: allLearned, vocabByHeadword: byHead, rng: seeded(seed) });
      expect(b).toContain(4);
      if (b.length === 2) {
        sawTwo = true;
        expect(b[0]).toBeLessThan(b[1]);
      }
    }
    expect(sawTwo).toBe(true);
  });

  it("no second blank when nothing else is known", () => {
    for (let seed = 1; seed < 20; seed++)
      expect(
        chooseBlanks({ sentence: long, target: "认识", progress: {}, vocabByHeadword: byHead, rng: seeded(seed) }),
      ).toEqual([4]);
  });

  it("grades: all right, target right only = close, target wrong", () => {
    expect(gradeBlanks(["很", "认识"], ["很", "认识"], "认识")).toBe("correct");
    expect(gradeBlanks(["很", "认识"], ["都", "认识"], "认识")).toBe("close");
    expect(gradeBlanks(["很", "认识"], ["很", "知道"], "认识")).toBe("wrong");
  });
});

describe("grading English", () => {
  it("takes the same words, whatever the punctuation, case, contractions or articles", () => {
    for (const [answer, reference] of [
      ["he did not come", "He didn't come."],
      ["It’s raining, what should we do", "It's raining—what should we do?"],
      ["I can not go", "I can't go."],
      ["let us go", "Let's go!"],
      ["i am teacher", "I'm a teacher."],
      ["this book costs 5.4 yuan", "This book costs 5.4 yuan."],
      ["10000 people", "10,000 people."],
      ["Grandma's part time job", "Grandma's part-time job."],
    ])
      expect(isExactEnglish(answer, reference), answer).toBe(true);
  });

  it("leaves anything else to the learner", () => {
    expect(isExactEnglish("He came", "He didn't come.")).toBe(false);
    expect(isExactEnglish("Dog bites man", "Man bites dog.")).toBe(false);
    expect(isExactEnglish("It costs 54 yuan", "It costs 5.4 yuan.")).toBe(false);
    expect(isExactEnglish("...", "The.")).toBe(false);
  });

  it("marks the reference words in the answer", () => {
    const ref = "He doesn't work part-time.";
    const got = matchEnglish("he does not have a part job", ref);
    expect(got.map((w) => w.text).join("")).toBe(ref);
    expect(got.filter((w) => w.hit).map((w) => w.text)).toEqual(["He", "doesn't", "part"]);
  });
});
