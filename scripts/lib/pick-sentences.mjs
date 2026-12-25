// What a sentence from outside needs to be used in practice, for the scripts
// that import them.

import * as OpenCC from "opencc-js";
import { loadCedict } from "./cedict.mjs";
import { positionOf } from "./vocab-words.mjs";

// Fits every exercise (fitsType in src/sentence-practice/pickSentence.ts).
const MIN_WORDS = 4;
const MAX_WORDS = 10;
const MAX_LENGTH = 16;
const LESSON = 5; // words learned together

const toSimplified = OpenCC.Converter({ from: "tw", to: "cn" });

export const hanOnly = (s) => s.replace(/[^\p{Script=Han}]/gu, "");

export function tidy(text) {
  return toSimplified(text)
    .replace(/[​﻿\s]/g, "")
    .replace(/,/g, "，")
    .replace(/\?/g, "？")
    .replace(/!/g, "！")
    .replace(/\.$/, "。")
    .replace(/(?<=\p{Script=Han})$/u, "。");
}

export const fits = (s) =>
  s.tok.length >= MIN_WORDS && s.tok.length <= MAX_WORDS && s.zh.length <= MAX_LENGTH;

// How many of a sentence's other words come later than this word's lesson.
export const laterWords = (tok, word) =>
  new Set(tok.filter((t) => t !== word && positionOf(t) >= positionOf(word) + LESSON)).size;

// A dictionary word may only be split where the corpus does it too (不是 → 不
// 是), or 着凉 "catch cold" would become 着 "-ing" and 凉 "cool".
export async function splitRule(corpus) {
  const cedict = await loadCedict();
  const pairs = new Set();
  for (const { tok } of corpus) tok.forEach((t, i) => i && pairs.add(`${tok[i - 1]} ${t}`));
  return (word, pieces) =>
    !cedict.has(word) || pieces.every((p, i) => i === 0 || pairs.has(`${pieces[i - 1]} ${p}`));
}
