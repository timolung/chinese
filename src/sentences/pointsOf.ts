// Which grammar points are about a word. Pure.

import type { GrammarEntry } from "./useGrammarPoints.ts";

// Han words that only describe the point: 用“吗”提问.
const DESCRIBES = new Set("用 提问 动词 名词 原因 依据 范围 频率 分数 转折 表示 句 时间 地点 人 数量 方式 目的".split(" "));

// Its own list, or the words its Chinese name gives: 时间副词(本来、才、曾经).
export function wordsOf(point: GrammarEntry): string[] {
  if (point.words) return point.words;
  const inside = [...point.label_zh.matchAll(/[(（]([^)）]*)[)）]/gu)].map((m) => m[1]).join("、");
  const han = (text: string) => text.match(/\p{Script=Han}+/gu) ?? [];
  const list = han(inside).length ? han(inside) : han(point.label_zh);
  return [...new Set(list.filter((w) => !DESCRIBES.has(w)))];
}

// The lowest level first.
export const grammarOf = (word: string, points: GrammarEntry[]): GrammarEntry[] =>
  points.filter((p) => p.note && wordsOf(p).includes(word)).sort((a, b) => a.level - b.level);
