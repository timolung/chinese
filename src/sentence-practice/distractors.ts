// Plausible-but-wrong alternatives for a word: favour shared characters,
// same part of speech, nearby HSK level, same length. Exclude near-
// synonyms (overlapping English gloss words) so a distractor rarely also
// fits the sentence. Vocab glosses are noisy (很 → "pretty; thrice; …"),
// so for function words we also exclude the same part of speech
// entirely: 因为/由于, 很/非常 are interchangeable far more often than
// two nouns or verbs are.

import type { Vocab } from "../data/types.ts";
import { sample } from "./rng.ts";
import type { Rng } from "./types.ts";

const STOP = new Set(
  "a an the to of in on at for with and or be is are as by from up out off it one sb sth someone something (used (a used etc".split(
    " ",
  ),
);

export function glossWords(v: Vocab): Set<string> {
  const out = new Set<string>();
  for (const e of v.english)
    for (const w of e.toLowerCase().split(/[^a-z']+/))
      if (w.length > 1 && !STOP.has(w)) out.add(w);
  return out;
}

function overlaps(a: Set<string>, b: Set<string>): boolean {
  for (const x of a) if (b.has(x)) return true;
  return false;
}

export function scoreDistractor(target: Vocab, c: Vocab): number {
  let s = 0;
  if ([...c.simplified].some((ch) => target.simplified.includes(ch))) s += 3;
  if (target.pos && c.pos === target.pos) s += 2;
  if (Math.abs(c.hsk_level - target.hsk_level) <= 1) s += 1;
  if (c.simplified.length === target.simplified.length) s += 1;
  return s;
}

const TOP = 12;
const KNOWN = 4; // a bit more than sharing a character

export const FUNCTION_POS = new Set([
  "adv", "conj", "prep", "part", "pron", "m", "num", "det",
]);

function substitutable(target: Vocab, c: Vocab): boolean {
  return !!target.pos && c.pos === target.pos && FUNCTION_POS.has(target.pos);
}

type Limits = { target: Vocab; exclude: Set<string>; avoidGloss: Set<string> };

function allowed(c: Vocab, { target, exclude, avoidGloss }: Limits): boolean {
  return (
    c.simplified !== target.simplified &&
    !exclude.has(c.simplified) &&
    !substitutable(target, c) &&
    !overlaps(glossWords(c), avoidGloss)
  );
}

// Distractors from a given set of words (a lesson's), however unlike the
// target they are. May find fewer than k.
export function pickPeers(args: Limits & { peers: Vocab[]; k: number; rng: Rng }): Vocab[] {
  return sample(args.peers.filter((c) => allowed(c, args)), args.k, args.rng);
}

export function pickDistractors(args: {
  target: Vocab;
  vocab: Vocab[];
  k: number;
  // Words that must not be offered (e.g. all tokens of the sentence).
  exclude: Set<string>;
  // Gloss words that must not overlap (target + other sentence words).
  avoidGloss: Set<string>;
  rng: Rng;
  // Words the learner has met. Favoured, or the answer is just the only
  // familiar word.
  known?: (v: Vocab) => boolean;
}): Vocab[] {
  const { target, vocab, k, exclude, avoidGloss, rng, known } = args;
  const pool = vocab.filter((c) => allowed(c, { target, exclude, avoidGloss }));
  const scored = pool
    .map((c) => ({ c, s: scoreDistractor(target, c) + (known?.(c) ? KNOWN : 0) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  // Keep all ties at the TOP cut so choice isn't biased by vocab order.
  const cutScore = scored[Math.min(TOP, scored.length) - 1]?.s ?? Infinity;
  const top = scored.filter((x) => x.s >= cutScore).map((x) => x.c);
  const picked = sample(top, k, rng);
  if (picked.length < k) {
    const rest = pool.filter(
      (c) =>
        !picked.includes(c) &&
        c.simplified.length === target.simplified.length,
    );
    picked.push(...sample(rest, k - picked.length, rng));
  }
  return picked;
}
