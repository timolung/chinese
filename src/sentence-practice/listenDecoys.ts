// Wrong tiles for a sentence that is heard. One sounds like the word being
// practiced where a word the learner has met does (买 for 卖), so it takes the
// character to tell. No other may sound just like a word of the sentence: with
// 他, 她 and 它 nobody could hear which is meant.

import type { Vocab } from "../data/types.ts";
import type { Sentence } from "../sentences/types.ts";
import { FUNCTION_POS, glossWords, looksLike } from "./distractors.ts";
import { sample } from "./rng.ts";
import type { Rng } from "./types.ts";

const TONES = /[\u0300\u0301\u0304\u030c]/g;
const said = (v: Vocab) => v.pinyin.toLowerCase().normalize("NFD").replace(/[^\p{L}\p{M}]/gu, "");
const toneless = (v: Vocab) => said(v).replace(TONES, "");

export function listenDecoys(args: {
  decoys: string[]; // as picked for word order
  sentence: Sentence;
  target: Vocab;
  vocab: Vocab[]; // to look for the sound-alike in
  vocabByHeadword: Map<string, Vocab>;
  rng: Rng;
}): string[] {
  const { sentence, target, vocab, vocabByHeadword, rng } = args;
  const words = sentence.tok.flatMap((t) => vocabByHeadword.get(t) ?? []);
  const heard = new Set(words.map(said));
  const decoys = args.decoys.filter((d) => {
    const v = vocabByHeadword.get(d);
    return !v || !heard.has(said(v));
  });

  const meanings = new Set(words.flatMap((v) => [...glossWords(v)]));
  const sound = toneless(target);
  const alike = vocab.filter(
    (v) =>
      v.simplified !== target.simplified &&
      v.simplified.length === target.simplified.length &&
      toneless(v) === sound &&
      !sentence.tok.includes(v.simplified) &&
      !decoys.includes(v.simplified) &&
      !(FUNCTION_POS.has(v.pos ?? "") && v.pos === target.pos) &&
      ![...glossWords(v)].some((w) => meanings.has(w)),
  );
  const [pick] = sample(alike, 1, rng);
  if (!pick) return decoys;
  // In place of one that doesn't look like the word, unless one was just left out.
  const spare = decoys.length < args.decoys.length ? undefined : decoys.find((d) => !looksLike(d, target.simplified));
  return [...decoys.filter((d) => d !== spare), pick.simplified];
}
