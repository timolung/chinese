// Shared CC-CEDICT parsing: download/cache the raw file, parse every
// entry (all readings), and pick / clean glosses so proper-noun lines
// ("surname Duan", capitalised pinyin) never shadow the common word.
// Used by build-cedict.mjs, fix-vocab-english.mjs, regloss-enrichment.mjs.

import { createWriteStream, existsSync, readFileSync, mkdirSync, createReadStream } from "node:fs";
import { createGunzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { homedir } from "node:os";
import { join } from "node:path";

const CACHE_DIR = join(homedir(), ".cache", "cedict");
const RAW_PATH = join(CACHE_DIR, "cedict_1_0_ts_utf-8_mdbg.u8");
const RAW_GZ_PATH = `${RAW_PATH}.gz`;
const URL = "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz";

const TONE_MARKS = {
  a: ["a", "ā", "á", "ǎ", "à", "a"],
  e: ["e", "ē", "é", "ě", "è", "e"],
  i: ["i", "ī", "í", "ǐ", "ì", "i"],
  o: ["o", "ō", "ó", "ǒ", "ò", "o"],
  u: ["u", "ū", "ú", "ǔ", "ù", "u"],
  "ü": ["ü", "ǖ", "ǘ", "ǚ", "ǜ", "ü"],
};

function numToneToDiacritic(syllable) {
  const s = syllable.replace(/u:/g, "ü");
  const m = s.match(/^([^0-5]*)([0-5]?)$/);
  if (!m) return s;
  const base = m[1];
  const tone = parseInt(m[2] || "0", 10);
  if (!tone) return base;
  const lower = base.toLowerCase();
  let idx = -1;
  if (lower.includes("a")) idx = lower.indexOf("a");
  else if (lower.includes("o")) idx = lower.indexOf("o");
  else if (lower.includes("e")) idx = lower.indexOf("e");
  else {
    const vowels = [...lower].map((c, i) => ("aeiouü".includes(c) ? i : -1)).filter((i) => i >= 0);
    idx = vowels.length ? vowels[vowels.length - 1] : -1;
  }
  if (idx < 0) return base;
  const key = base[idx].toLowerCase();
  if (!TONE_MARKS[key]) return base;
  return base.slice(0, idx) + TONE_MARKS[key][tone] + base.slice(idx + 1);
}

export function pinyinNumToDiacritics(pinyin) {
  return pinyin.split(/\s+/).map(numToneToDiacritic).join("");
}

export async function ensureRaw() {
  if (existsSync(RAW_PATH)) return RAW_PATH;
  mkdirSync(CACHE_DIR, { recursive: true });
  console.log("Downloading CEDICT (~4MB) ...");
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(RAW_GZ_PATH));
  await pipeline(createReadStream(RAW_GZ_PATH), createGunzip(), createWriteStream(RAW_PATH));
  return RAW_PATH;
}

// simplified → [{ pinyin (diacritics), proper, english[] }] in file order.
export async function loadCedict() {
  const raw = readFileSync(await ensureRaw(), "utf8");
  const map = new Map();
  for (const line of raw.split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+\/(.+)\/\s*$/);
    if (!m) continue;
    const [, , simp, pinyinNum, glossesRaw] = m;
    const english = glossesRaw.split("/").filter((g) => g.trim() !== "");
    const entry = {
      pinyin: pinyinNumToDiacritics(pinyinNum),
      // Per-character readings, for aligning a word's chars to senses.
      syllables: pinyinNum.split(/\s+/).map(numToneToDiacritic),
      // Proper nouns (surnames, places) have a capitalised first syllable.
      proper: /^[A-Z]/.test(pinyinNum),
      english,
    };
    const list = map.get(simp);
    if (list) list.push(entry);
    else map.set(simp, [entry]);
  }
  return map;
}

const norm = (p) => p.normalize("NFC").toLowerCase().replace(/[\s'·-]/g, "");

// Best entry: among those matching `pinyin` (if given and any match),
// the first one with a real gloss, so entries that are only "surname
// X" / "used in …" / "variant of …" never shadow the word: 段 → duàn
// "paragraph", 单 → dān "single". File order otherwise wins (长 cháng,
// 俄 "Russia").
export function pickEntry(entries, pinyin) {
  if (!entries || entries.length === 0) return null;
  let pool = entries;
  if (pinyin) {
    const want = norm(pinyin);
    const hits = entries.filter((e) => norm(e.pinyin) === want);
    if (hits.length) pool = hits;
    // Same reading as a surname line (段 duàn / Duàn): prefer lowercase.
    const common = pool.filter((e) => !e.proper);
    if (hits.length && common.length) pool = common;
  }
  const first = pool.find((e) => e.english.some((g) => !JUNK.test(g))) ?? pool[0];
  // One simplified char can merge several traditional entries with the
  // same reading (台 = 臺 platform / 檯 desk / 台 "you"): take the
  // richest of those.
  const real = (e) => e.english.filter((g) => !JUNK.test(g)).length;
  const same = pool.filter((e) => e.proper === first.proper && norm(e.pinyin) === norm(first.pinyin));
  return same.reduce((best, e) => (real(e) > real(best) ? e : best), first);
}

const JUNK = /^(surname |old variant of|variant of|used in |see |CL:|also written|abbr\. for|Japanese variant|\(archaic\) variant)/i;

// Meaningful glosses first; "surname X" etc. kept only if nothing else.
// Radical descriptions like `"weapon" radical in Chinese characters`
// collapse to the quoted word.
export function cleanGlosses(english) {
  const out = [];
  for (const g of english) {
    const q = g.match(/^"([^"]+)" (?:radical|component)\b/i);
    if (q) out.push(q[1]);
    else if (!JUNK.test(g)) out.push(g);
  }
  return out.length ? out : english.slice();
}

// Glosses with junk moved to the end (keeps everything, for dictionaries).
export function orderGlosses(english) {
  const good = english.filter((g) => !JUNK.test(g));
  const rest = english.filter((g) => JUNK.test(g));
  return [...good, ...rest];
}
