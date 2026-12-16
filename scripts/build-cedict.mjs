#!/usr/bin/env node
// One-shot: downloads CEDICT if not cached, parses it, writes a lean
// JSON dictionary keyed by simplified text to data/cedict.json.
// That file is gitignored. It's regenerated from mdbg.net on each
// deploy (see .github/workflows/deploy.yml) and shipped as a static
// asset for client-side word lookup in stories. Also read directly
// by local import scripts on your Mac.

import { createWriteStream, existsSync, writeFileSync, readFileSync } from "node:fs";
import { createGunzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CACHE_DIR = join(homedir(), ".cache", "cedict");
const RAW_PATH = join(CACHE_DIR, "cedict_1_0_ts_utf-8_mdbg.u8");
const RAW_GZ_PATH = `${RAW_PATH}.gz`;
const OUT_PATH = join(REPO_ROOT, "data", "cedict.json");
const URL =
  "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz";

// Pinyin number → diacritic conversion (CEDICT uses tone numbers)
const TONE_MARKS = {
  a: ["a", "ā", "á", "ǎ", "à", "a"],
  e: ["e", "ē", "é", "ě", "è", "e"],
  i: ["i", "ī", "í", "ǐ", "ì", "i"],
  o: ["o", "ō", "ó", "ǒ", "ò", "o"],
  u: ["u", "ū", "ú", "ǔ", "ù", "u"],
  "ü": ["ü", "ǖ", "ǘ", "ǚ", "ǜ", "ü"],
};

function numToneToDiacritic(syllable) {
  // u: → ü
  let s = syllable.replace(/u:/g, "ü");
  const m = s.match(/^([^0-5]*)([0-5]?)$/);
  if (!m) return s;
  const base = m[1];
  const tone = parseInt(m[2] || "0", 10);
  if (!tone) return base;
  // tone-mark priority: a > o > e > (iu/ui last vowel) > single vowel
  const lower = base.toLowerCase();
  let idx = -1;
  if (lower.includes("a")) idx = lower.indexOf("a");
  else if (lower.includes("o")) idx = lower.indexOf("o");
  else if (lower.includes("e")) idx = lower.indexOf("e");
  else {
    // iu, ui: mark the second vowel
    const vowels = [...lower].map((c, i) => "aeiouü".includes(c) ? i : -1).filter((i) => i >= 0);
    idx = vowels.length ? vowels[vowels.length - 1] : -1;
  }
  if (idx < 0) return base;
  const ch = base[idx];
  const key = ch.toLowerCase();
  if (!TONE_MARKS[key]) return base;
  return base.slice(0, idx) + TONE_MARKS[key][tone] + base.slice(idx + 1);
}

function pinyinNumToDiacritics(pinyin) {
  return pinyin
    .split(/\s+/)
    .map(numToneToDiacritic)
    .join("");
}

async function ensureRaw() {
  if (existsSync(RAW_PATH)) return;
  mkdirSync(CACHE_DIR, { recursive: true });
  console.log("Downloading CEDICT (~4MB) ...");
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  const gzStream = createWriteStream(RAW_GZ_PATH);
  await pipeline(Readable.fromWeb(res.body), gzStream);
  console.log("Decompressing ...");
  const inp = (await import("node:fs")).createReadStream(RAW_GZ_PATH);
  const out = createWriteStream(RAW_PATH);
  await pipeline(inp, createGunzip(), out);
}

await ensureRaw();

console.log("Parsing CEDICT ...");
const raw = readFileSync(RAW_PATH, "utf8");
const dict = {}; // simplified → { pinyin, english[] }

let kept = 0;
for (const line of raw.split("\n")) {
  if (!line || line.startsWith("#")) continue;
  // Format: TRAD SIMP [pinyin1 pinyin2 ...] /gloss1/gloss2/.../
  const m = line.match(/^(\S+)\s+(\S+)\s+\[([^\]]+)\]\s+\/(.+)\/\s*$/);
  if (!m) continue;
  const [, , simp, pinyinNum, glossesRaw] = m;
  const english = glossesRaw.split("/").filter((g) => g.trim() !== "");
  const pinyin = pinyinNumToDiacritics(pinyinNum);
  // Keep the first definition encountered; CEDICT lines are not sorted
  // by relevance but duplicates are rare for the same simplified form.
  if (!dict[simp]) {
    dict[simp] = { pinyin, english };
    kept++;
  }
}

writeFileSync(OUT_PATH, JSON.stringify(dict));
console.log(`✓ Wrote ${OUT_PATH} (${kept.toLocaleString()} entries)`);
