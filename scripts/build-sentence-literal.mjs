#!/usr/bin/env node
// Word-by-word literal English glosses for every corpus sentence, so
// Translate can show "if · you · have · time …" under a loose English
// translation. Local, free: CC-CEDICT (reading-aware via the
// sentence's pinyin) plus a small table for function words.
//   node scripts/build-sentence-literal.mjs
// Writes data/sentence-literal.json: { [sentenceId]: string[] } with
// one gloss per entry of sentence.tok ("" where none).

import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanGlosses, loadCedict, pickEntry } from "./lib/cedict.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CORPUS = join(REPO_ROOT, "data", "sentence-corpus.json");
const OUT = join(REPO_ROOT, "data", "sentence-literal.json");

// Function words whose dictionary senses read badly as a literal gloss.
const PARTICLES = {
  的: "'s", 地: "-ly", 得: "(so that)", 了: "(done)", 着: "(-ing)",
  过: "(ever)", 吗: "?", 呢: "(and?)", 吧: "(let's)", 啊: "(ah)",
  呀: "(ah)", 嘛: "(obviously)", 哦: "(oh)", 啦: "(!)", 们: "(plural)",
  把: "(take)", 被: "(by)", 所: "(that which)", 之: "'s", 于: "at",
  是: "is", 在: "at", 和: "and", 跟: "with", 给: "give/for",
  的话: "if", 个: "(measure)", 只: "only", 就: "then", 都: "all",
  也: "also", 还: "still", 又: "again", 才: "only then", 很: "very",
  不: "not", 没: "not", 没有: "not have", 这: "this", 那: "that",
  这个: "this", 那个: "that", 一个: "a", 一下: "a bit", 一些: "some",
  有: "have", 要: "want/will", 会: "can/will", 能: "can", 可以: "may",
  来: "come", 去: "go", 说: "say", 想: "want/think", 让: "let",
  对: "to/correct", 从: "from", 向: "toward", 比: "than", 为: "for",
  因为: "because", 所以: "so", 但是: "but", 可是: "but", 如果: "if",
  虽然: "although", 而且: "and also", 还是: "or/still", 或者: "or",
  我: "I", 你: "you", 他: "he", 她: "she", 它: "it", 您: "you (polite)",
  我们: "we", 你们: "you all", 他们: "they", 她们: "they", 自己: "self",
  什么: "what", 怎么: "how", 为什么: "why", 哪: "which", 哪儿: "where",
  哪里: "where", 谁: "who", 多少: "how many", 几: "how many",
  钱: "money", 元: "yuan", 块钱: "yuan", 毛: "dime",
  时间: "time", 玩儿: "play", 玩: "play", 学校: "school", 别: "don't",
  先: "first", 再: "again", 已经: "already", 正在: "(in the middle of)",
  不要: "don't", 应该: "should", 必须: "must", 已: "already",
};

const HAN = /\p{Script=Han}/u;

// Context rule: right after 这/那/每/几 or a number, a character with a
// "classifier for …" sense is a measure word (这本书: 本 is not "root").
const COUNTER_BEFORE = /^([这那哪每几两半多]|[一二三四五六七八九十百千万零两]+|\d+)$/;
// Nouns that also follow numbers; keep their own meaning.
const NOT_MEASURE = new Set(["年", "天", "岁", "人", "点", "下", "百", "十", "千", "万", "两", "是", "了", "月", "号", "分", "秒", "周"]);
// Measure words that are clearer as their own meaning (一杯茶 "a cup").
const AFTER_COUNT = {
  块: "kuai (yuan)", 毛: "dime", 杯: "cup", 瓶: "bottle", 碗: "bowl",
  盒: "box", 箱: "box", 包: "pack", 袋: "bag", 斤: "jin (½ kg)",
  公斤: "kg", 米: "meter", 次: "time(s)", 遍: "time(s)", 层: "floor",
  页: "page", 步: "step", 句: "sentence", 口: "mouthful", 双: "pair",
  对: "pair", 半: "half", 些: "some",
};

function measureGloss(cedict, word, reading, prev) {
  if (!prev || !COUNTER_BEFORE.test(prev)) return null;
  if (AFTER_COUNT[word]) return AFTER_COUNT[word];
  if ([...word].length !== 1) return null;
  if (NOT_MEASURE.has(word)) return null;
  const e = pickEntry(cedict.get(word), reading);
  const isClassifier = e?.english.some((g) => /^(classifier|measure word) for/i.test(g));
  return isClassifier ? "(measure)" : null;
}

function tidy(g) {
  return g
    .replace(/^(\((bound form|literary|coll\.|old|archaic|dialect|Tw|classical|formal|lit\.)\)\s*)+/gi, "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s*\[[^\]]*\]/g, "")
    .trim()
    .replace(/^to /, "");
}

function gloss(cedict, word, reading) {
  if (PARTICLES[word]) return PARTICLES[word];
  const e = pickEntry(cedict.get(word), reading);
  if (!e) return "";
  const senses = cleanGlosses(e.english)
    .flatMap((g) => g.split(/;\s*/))
    .map(tidy)
    .filter((g) => g && !/^(surname|abbr|CL:|see |used in|variant)/i.test(g));
  const g = senses.find((s) => s.length <= 18) ?? senses[0] ?? "";
  return g.length > 20 ? g.slice(0, 18).trimEnd() + "…" : g;
}

// Split pinyin syllables across tokens by Han char count; erhua 儿 after
// a syllable ending in r takes no syllable of its own.
function readings(tok, py) {
  const syl = py.trim().split(/\s+/).filter((p) => /[a-zü]/i.test(p));
  const out = [];
  let i = 0;
  for (const t of tok) {
    const chars = [...t].filter((c) => HAN.test(c));
    const parts = [];
    for (let k = 0; k < chars.length; k++) {
      if (chars[k] === "儿" && k > 0 && /r$/i.test(parts[parts.length - 1] ?? "")) continue;
      parts.push(syl[i++] ?? "");
    }
    out.push(parts.join(""));
  }
  return i === syl.length ? out : null;
}

const cedict = await loadCedict();
const { sentences } = JSON.parse(readFileSync(CORPUS, "utf8"));
const out = {};
let words = 0, empty = 0;
for (const s of sentences) {
  const rd = readings(s.tok, s.py);
  out[s.id] = s.tok.map((t, i) => {
    if (!HAN.test(t)) return "";
    words++;
    const g =
      measureGloss(cedict, t, rd?.[i] || null, s.tok[i - 1]) ??
      gloss(cedict, t, rd?.[i] || null);
    if (!g) empty++;
    return g;
  });
}
const ids = Object.keys(out).sort();
writeFileSync(OUT, "{\n" + ids.map((id) => `${JSON.stringify(id)}:${JSON.stringify(out[id])}`).join(",\n") + "\n}\n");
console.log(`✓ ${ids.length} sentences, ${words} words, ${empty} without gloss → ${OUT}`);
const sample = sentences.filter((x) => /这本书一百|那家企业|三张|一杯/.test(x.zh)).slice(0, 4).map((x) => x.id);
for (const id of ["hsk2-0290", ...sample]) {
  const s = sentences.find((x) => x.id === id);
  console.log(`${s.en}\n   ${s.tok.map((t, i) => `${t}=${out[id][i]}`).join(" | ")}`);
}
