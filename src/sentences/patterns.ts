// Words that together mean something you couldn't tell from each: 什么都 is
// "everything", not "what all". Hand-picked: a pattern whose words mean what
// you'd expect isn't here, nor one with a card of its own (越来越). Pure.

import type { Sentence } from "./types.ts";

export type Pattern = {
  zh: string;
  en: string;
  note?: string; // the grammar point that says more
};

type Rule = {
  is: RegExp; // on the words of a sentence, each with a space on both sides
  en?: RegExp; // and on its English, where the words alone don't settle it
  say: (m: RegExpExecArray) => Pattern;
};

// Up to n words, not past a comma.
const words = (n: number, from = 1) => `(?:[^\\s，。、；：？！,?!“”]+ ){${from},${n}}`;
const NOT = "(?:不|没|没有|别|未|不能|不会|不想|不敢|不要|不肯|不是)";
const re = (pattern: string) => new RegExp(` ${pattern} `, "u");

const ANY: Record<string, [string, string]> = {
  什么: ["everything, anything", "nothing, not anything"],
  谁: ["everyone, anyone", "no one"],
  哪儿: ["everywhere, anywhere", "nowhere"],
  哪里: ["everywhere, anywhere", "nowhere"],
};
// 见谁都不高兴 is about everyone: the "not" goes with what comes after.
const OBJECT = /(?:见|对|说|做|学|跟|比|吃|看|听|去) $/u;

const RULES: Rule[] = [
  {
    is: re("(不管|无论|不论) .*(都|也)"),
    say: (m) => ({ zh: `${m[1]}…${m[2]}`, en: "no matter (what, who, how…)", note: m[1] === "不管" ? "4-53" : "4-54" }),
  },
  {
    is: re("除了 .*(都|也|还|还有)"),
    en: /except|apart|but |besides|in addition|as well|not only|other than|aside/i,
    say: (m) => {
      // 除了水果，他什么都没吃: 都 leaves out, 还 and 也 add, unless 也 is of 什么也没.
      const out = m[1] === "都" || re(`(?:什么|谁|一|一个) ${words(1, 0)}也 ${NOT}`).test(m.input);
      return { zh: `除了…${m[1]}`, en: out ? "all except" : "besides, as well as", note: "3-38" };
    },
  },
  {
    is: re(`连 ${words(6)}(都|也)`),
    say: (m) => ({ zh: `连…${m[1]}`, en: "even", note: "4-66" }),
  },
  {
    is: re(`(一点|一点儿|一 点|一 点儿) (都|也) ${words(2, 0)}?${NOT}`),
    say: (m) => ({ zh: `${m[1].replace(" ", "")}${m[2]}${/没/.test(m[0]) ? "没" : "不"}`, en: "not at all", note: "3-75" }),
  },
  {
    is: re(`(?<!(?:任何|每|第|这|那|同|唯) )一 (?!整|天|年|会儿|路)${words(2)}(都|也) ${NOT}`),
    say: (m) => ({ zh: `一…${m[1]}${/没/.test(m[0]) ? "没" : "不"}`, en: "not a single one, not at all", note: "3-41" }),
  },
  {
    // Also 什么都看不见, 谁也没法反驳.
    is: re(`(什么|谁|哪儿|哪里) (都|也)( ${words(1, 0)}?\\S*([不没别])\\S*)?`),
    say: (m) => {
      const not = m[4] && !OBJECT.test(m.input.slice(0, m.index + 1));
      return { zh: m[1] + m[2] + (not ? `…${m[4]}` : ""), en: ANY[m[1]][not ? 1 : 0], note: "3-07" };
    },
  },
  {
    is: re(`什么 ${words(2)}(都|也)`),
    say: (m) => ({ zh: `什么…${m[1]}`, en: "any, whatever", note: "3-07" }),
  },
  {
    is: re(`怎么 (?!每)${words(3)}(?:， )?${words(1, 0)}(都|也)`),
    say: (m) => ({ zh: `怎么…${m[1]}`, en: "however, no matter how", note: "3-07" }),
  },
  { is: /越 (?!来)\S+ .*越 /u, say: () => ({ zh: "越…越", en: "the more… the more", note: "3-42" }) },
  {
    is: re(`一 ${words(4)}(?:， )?(?!很 ?快)${words(2, 0)}就`),
    en: /as soon as|^once |the moment|the minute|whenever/i,
    say: () => ({ zh: "一…就", en: "as soon as" }),
  },
  { is: re(`又 ${words(3)}又`), say: () => ({ zh: "又…又", en: "both… and", note: "3-63" }) },
  {
    is: re(`再 (?:难|大|多|忙|贵|远|晚|苦|累|陡|好|小|快|冷|热|华丽|精密) .*(也|都)`),
    say: (m) => ({ zh: `再…${m[1]}`, en: "however, no matter how" }),
  },
  { is: re("一边 .*一边"), say: () => ({ zh: "一边…一边", en: "while, at the same time", note: "x-yibian" }) },
  {
    is: / (?<!很 )(快要|就要|快|要) [^，。？！]*了 /u,
    en: /about to|\bsoon\b|almost|nearly|going to|approaching/i,
    say: (m) => ({ zh: `${m[1]}…了`, en: "almost, about to", note: "2-81" }),
  },
  { is: re("对 .*来说"), say: () => ({ zh: "对…来说", en: "for (someone), as they see it", note: "3-40" }) },
];

// " 我们 走 ， 他 来 ": the words of a sentence don't include its commas.
function spaced(zh: string, tok: string[]): string {
  let at = 0;
  let out = " ";
  for (const word of tok) {
    const next = zh.indexOf(word, at);
    if (/\S/u.test(zh.slice(at, next))) out += "， ";
    out += word + " ";
    at = next + word.length;
  }
  return out;
}

// The first that fits: one line is enough.
export function patternIn({ zh, tok, en }: Pick<Sentence, "zh" | "tok" | "en">): Pattern | null {
  const text = spaced(zh, tok);
  for (const rule of RULES) {
    const m = rule.is.exec(text);
    if (m && (!rule.en || rule.en.test(en))) return rule.say(m);
  }
  return null;
}
