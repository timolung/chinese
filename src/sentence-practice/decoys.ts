// Decoy tiles for word order: plausible alternatives to words in the
// sentence, falling back to random words from the target's section,
// then its HSK level.

import type { Vocab } from "../data/types.ts";
import type { Sentence } from "../sentences/types.ts";
import { glossWords, pickDistractors, pickLookalike } from "./distractors.ts";
import { sample } from "./rng.ts";
import type { Rng } from "./types.ts";

const HAN = /\p{Script=Han}/u;

export function decoyCount(tokens: number): number {
  return Math.min(4, Math.max(2, Math.round(tokens / 3)));
}

export function pickDecoys(args: {
  sentence: Sentence;
  target: Vocab;
  vocab: Vocab[];
  vocabByHeadword: Map<string, Vocab>;
  rng: Rng;
  known?: (v: Vocab) => boolean; // see pickDistractors
  peers?: Vocab[]; // the lesson's words: one tile then looks like the target
}): string[] {
  const { sentence, target, vocab, vocabByHeadword, rng, known, peers } = args;
  const k = decoyCount(sentence.tok.length);
  const exclude = new Set(sentence.tok);
  const avoidGloss = new Set<string>();
  for (const t of sentence.tok) {
    const v = vocabByHeadword.get(t);
    if (v) for (const g of glossWords(v)) avoidGloss.add(g);
  }
  const ok = (v: Vocab) =>
    !exclude.has(v.simplified) &&
    ![...glossWords(v)].some((g) => avoidGloss.has(g));

  const out: string[] = [];
  const add = (v: Vocab) => {
    out.push(v.simplified);
    exclude.add(v.simplified);
  };

  if (peers) {
    const v = pickLookalike({
      to: target,
      target,
      vocab,
      exclude: new Set([...exclude, ...peers.map((p) => p.simplified)]),
      avoidGloss,
      rng,
      known: known ?? (() => false),
    });
    if (v) add(v);
  }

  const sources = sample(
    [...new Set(sentence.tok)].filter(
      (t) => HAN.test(t) && vocabByHeadword.has(t),
    ),
    k,
    rng,
  );
  for (const t of sources) {
    if (out.length >= k) break;
    const [d] = pickDistractors({
      target: vocabByHeadword.get(t)!,
      vocab,
      k: 1,
      exclude,
      avoidGloss,
      rng,
      known,
    });
    if (d) add(d);
  }
  for (const pool of [
    vocab.filter((v) => target.section && v.section === target.section),
    vocab.filter((v) => v.hsk_level === target.hsk_level),
  ]) {
    if (out.length >= k) break;
    for (const v of sample(pool.filter(ok), k - out.length, rng)) add(v);
  }
  return out.slice(0, k);
}
