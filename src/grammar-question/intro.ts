// The first time a grammar point comes up, its question has a short explanation above it, with an
// example the question isn't about. Pure.

import { patternIn, type Pattern } from "../sentences/patterns.ts";
import type { Sentence } from "../sentences/types.ts";
import { WHY, type GrammarData, type GrammarQuestion, type OrderKind } from "./pick.ts";

export type GrammarIntro = { point: string; text: string; example?: Sentence };

// What 不管 and 无论 have in common is explained once.
const SAME: Record<string, string> = { "4-54": "4-53" };
export const pointOf = (p: Pattern): string => (p.note ? (SAME[p.note] ?? p.note) : p.zh);

export const PATTERN_POINTS: Record<string, string> = {
  "2-81": "快, 要, 快要 or 就要 with 了 at the end: something is about to happen.",
  "x-yibian": "一边 goes before each of two verbs: someone does both at the same time.",
  "3-07": "A question word with 都 or 也 after it means every or any: 谁都 is everyone. With 不 or 没 it means none: 谁都不 is no one.",
  "3-38": "除了 A with 还 or 也: A, and more besides. With 都: all except A.",
  "3-41": "一 and a measure word, then 都 or 也 with 不 or 没: not even one.",
  "3-42": "越 A 越 B: the more A, the more B.",
  "3-63": "又 goes before each of two words: both are true.",
  "3-75": "一点 with 都 or 也, then 不 or 没: not in the least.",
  "4-53": "After 不管, 无论 or 不论 comes something open, like 谁 or 多. What follows 都 or 也 is true in every case.",
  "4-66": "连 goes before what you'd least expect, then 都 or 也.",
  "一…就": "一 goes before the first thing and 就 before the second, which follows right away.",
  "再…也": "再 and an adjective, then 也 or 都: it makes no difference how much.",
  "再…都": "再 and an adjective, then 也 or 都: it makes no difference how much.",
};

// null once the point has been explained.
export function introFor(
  question: GrammarQuestion,
  data: GrammarData,
  byId: Map<string, Sentence>,
  known: (s: Sentence) => boolean,
  explained: Set<string>,
): GrammarIntro | null {
  const { sentence } = question;
  const asked = question.pattern ? patternIn(sentence) : null;
  const kind = (Object.keys(WHY) as OrderKind[]).find((k) => WHY[k] === question.why);
  const point = asked ? pointOf(asked) : kind;
  const text = asked ? PATTERN_POINTS[pointOf(asked)] : kind && WHY[kind];
  if (!point || !text || explained.has(point)) return null;

  const ids = asked ? data.pattern : data.order.filter((o) => o.kind === kind).map((o) => o.s);
  // Lowest first: words that are known, the very same pattern, short.
  const cost = (s: Sentence) =>
    (known(s) ? 0 : 1000) + (asked && patternIn(s)?.zh !== asked.zh ? 100 : 0) + s.zh.length;
  const [example] = ids
    .flatMap((id) => byId.get(id) ?? [])
    .filter((s) => s.zh !== sentence.zh && (!asked || pointOf(patternIn(s)!) === point))
    .sort((a, b) => cost(a) - cost(b));
  return { point, text, example };
}
