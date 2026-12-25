// Pinyin for a new sentence, one syllable per character, written the way
// data/sentence-corpus.json does. A word takes the reading it has there;
// where that varies (得, 长, 一), pinyin-pro decides from the context.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { pinyin } from "pinyin-pro";
import { vocab } from "./vocab-words.mjs";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const HAN = /\p{Script=Han}/u;
const USUAL = 0.95; // share of a word's uses, to count as its reading

const posOf = new Map(vocab.map((v) => [v.simplified, v.pos]));

const MADE_INTO = /^(以|选|转|任命|当选|转化)$/; // 以…为, 选…为: 为 is wéi
const COUNTED = /^(一|二|两|三|四|五|六|七|八|九|十|百|几|这|那|哪|每|整|另|半)$/;

// Characters whose reading depends on their neighbours in ways pinyin-pro often
// misses. null: no rule. With them, 99.6% of the corpus syllables come out right.
function byRule(word, before, after) {
  const prev = before.at(-1) ?? "";
  const next = after[0] ?? "";
  switch (word) {
    case "个":
      return "ge";
    case "得":
      if (next === "理") return "dé";
      if (next === "了" && (prev === "只有" || /^(pron|adv)$/.test(posOf.get(prev)))) return "dé";
      if (/^[一二三四五六七八九十]$/.test(prev) || (next === "不" && posOf.get(prev) === "n")) return "dé";
      if (/^[这那]$/.test(prev)) return "děi";
      return !prev || (/^(pron|adv)$/.test(posOf.get(prev)) && next !== "来") ? "děi" : "de";
    case "地": {
      const ground = !next || /^(的|里|上|下|很|是|不|都|也|有|被)$/.test(next);
      return ground || !prev || COUNTED.test(prev) || /^(片|块|各|当|本|此|在)$/.test(prev) ? "dì" : "de";
    }
    case "过":
      return posOf.get(prev) === "v" ? "guo" : "guò";
    case "只":
      return (COUNTED.test(prev) || prev === "像") && !/^(v|adv|aux)/.test(posOf.get(next)) && next !== "会" ? "zhī" : "zhǐ";
    case "教":
      return prev === "任" ? "jiào" : "jiāo";
    case "长":
      return /^(得|出来|大|成|满|出|高)$|^不出/.test(next === "不" ? next + after[1] : next) ? "zhǎng" : null;
    case "干":
      return /^(没|弄|抹|擦|烧|吹|晒|烘|拧|不|太|又|晾)$/.test(prev) || next === "性" ? "gān" : "gàn";
    case "系":
      return /^(领带|鞋|安全带|上|好|牢)$/.test(next) ? "jì" : null;
    case "转":
      return before.includes("围") || before.includes("绕") ? "zhuàn" : null;
    case "种":
      return next === "了" ? "zhòng" : null;
    case "处":
      return next === "事" ? "chǔ" : null;
    case "待":
      return "dāi";
    case "倒":
      return /^(也|是|没|没有|杯|一|要|入)$/.test(next) ? "dào" : null;
    case "当":
      return before.includes("把") ? "dàng" : "dāng";
    case "乐":
      return /^(流行|古典)$/.test(prev) ? "yuè" : null;
    case "量":
      return /^(信息|运动)$/.test(prev) ? "liàng" : null;
    case "为":
      if (after.includes("所") || before.some((w) => MADE_INTO.test(w))) return "wéi";
      return prev === "在" || posOf.get(next) === "pron" ? "wèi" : null;
    case "中":
      return next === "了" && posOf.get(prev) === "pron" ? "zhòng" : null;
    case "还":
      return next === "的" ? "huán" : null;
    case "着":
      return prev === "逮" ? "zháo" : null;
    case "薄":
      return prev === "稀" ? "bó" : null;
    case "吐":
      return next === "了" ? "tù" : null;
    case "通":
      return COUNTED.test(prev) ? "tòng" : "tōng";
    case "划":
      return "huá";
    case "炸":
      return /^(鸡|鱼|肉|油条|薯条|土豆|红薯)$/.test(next) ? "zhá" : "zhà";
    default:
      return null;
  }
}

const hanCount = (word) => [...word].filter((c) => HAN.test(c)).length;

// word → its usual syllables
export function learnReadings(sentences) {
  const seen = new Map();
  for (const { tok, py } of sentences) {
    const syllables = py.toLowerCase().split(/\s+/);
    // Fewer syllables than characters: a 儿 is folded in. Skip those.
    if (syllables.length !== tok.reduce((n, t) => n + hanCount(t), 0)) continue;
    let i = 0;
    for (const word of tok) {
      const reading = syllables.slice(i, (i += hanCount(word))).join(" ");
      const counts = seen.get(word) ?? new Map();
      seen.set(word, counts.set(reading, (counts.get(reading) ?? 0) + 1));
    }
  }
  const usual = new Map();
  for (const [word, counts] of seen) {
    const total = [...counts.values()].reduce((a, b) => a + b);
    const [reading, n] = [...counts].sort((a, b) => b[1] - a[1])[0];
    if (n / total >= USUAL) usual.set(word, reading.split(" "));
  }
  return usual;
}

export function makePinyin(readings) {
  return (zh, tok) => {
    const inContext = pinyin(zh, { type: "array", nonZh: "removed" });
    let i = 0;
    return tok
      .flatMap((word, at) => {
        const n = hanCount(word);
        const guess = inContext.slice(i, (i += n));
        return byRule(word, tok.slice(0, at), tok.slice(at + 1)) ?? readings.get(word) ?? guess;
      })
      .join(" ");
  };
}

export function sentencePinyin() {
  const corpus = JSON.parse(readFileSync(join(REPO_ROOT, "data", "sentence-corpus.json"), "utf8"));
  return makePinyin(learnReadings(corpus.sentences));
}
