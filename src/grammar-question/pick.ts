// The one grammar question of a lesson, about a sentence whose words are all known:
//   pattern  "What does 什么都 mean here?"
//   order    "Which one is right?": the sentence, and two orders English leads to.
// Which sentences have one is in data/grammar-questions.json, read through by hand. Pure.

import { patternIn } from "../sentences/patterns.ts";
import type { Sentence } from "../sentences/types.ts";

export type OrderKind = keyof typeof WHY;
export type GrammarData = {
  pattern: string[]; // sentence ids
  order: { s: string; kind: OrderKind; wrong: string[] }[];
};

export type GrammarQuestion = {
  sentence: Sentence;
  right: string;
  choices: string[];
  pattern?: string; // missing for word order
  why?: string;
};

export const WHY = {
  q: "什么, 谁 and 哪儿 stay where the answer would be.",
  time: "When it happens goes before the verb, never at the end.",
  adv: "都, 也, 只 and 已经 go after the subject, before the verb.",
  zai: "Where it happens goes before the verb.",
  yiqi: "Together with whom goes before the verb.",
  cong: "From where goes before the verb.",
  dui: "对 and who or what it's about go before the verb or adjective.",
  li: "离 and the other place go before 远 or 近.",
  bi: "A 比 B comes first, then the difference.",
  de: "First the verb, then 得, then how.",
  ba: "First who does it, then 把 and the thing, then the verb.",
  bei: "被, and who did it, go before the verb.",
};

const CHOICES = 4;
// Too close in meaning to tell apart as answers.
const ALIKE = [/any|whatever|however|no matter/, /besides|both|at the same time/, /even|not a single|not at all/];
const alike = (a: string, b: string) => ALIKE.some((r) => r.test(a) && r.test(b));

export function grammarQuestion(
  data: GrammarData,
  byId: Map<string, Sentence>,
  known: (s: Sentence) => boolean, // all its words
  asked: Set<string>, // sentence ids, lately
  rand: () => number,
  only?: string, // the sentence to ask about again
): GrammarQuestion | null {
  const pick = <T,>(all: T[]): T => all[Math.floor(rand() * all.length)];
  const shuffled = <T,>(all: T[]): T[] =>
    all.map((x) => [rand(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
  const usable = (id: string) => {
    const s = byId.get(id);
    return s && (only ? id === only : !asked.has(id) && known(s)) ? s : null;
  };
  const patterns = data.pattern.filter(usable);
  const orders = data.order.filter((o) => usable(o.s));

  if (patterns.length > 0 && (orders.length === 0 || rand() < 0.5)) {
    const sentence = byId.get(pick(patterns))!;
    const { zh, en, note } = patternIn(sentence)!;
    const others = new Set<string>();
    for (const id of shuffled(data.pattern)) {
      const s = byId.get(id);
      const p = s && patternIn(s);
      if (p && p.en !== en && !(note && p.note === note) && ![en, ...others].some((o) => alike(o, p.en))) others.add(p.en);
      if (others.size === CHOICES - 1) break;
    }
    return { sentence, pattern: zh, right: en, choices: shuffled([en, ...others]) };
  }
  if (orders.length === 0) return null;
  // Any kind as often as another: there are many more of some.
  const kind = pick([...new Set(orders.map((o) => o.kind))]);
  const { s, wrong } = pick(orders.filter((o) => o.kind === kind));
  const sentence = byId.get(s)!;
  const right = sentence.tok.join("");
  return { sentence, right, choices: shuffled([right, ...wrong]), why: WHY[kind] };
}
