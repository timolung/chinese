#!/usr/bin/env node
// Enrich data/vocab.json with:
//   - pos            short part-of-speech tag (n, v, adj, adv, m, ...)
//   - classifier     preferred measure word (from TSV's CL: marker)
//   - freq_rank      rank in jieba's frequency dict (1 = most common)
// And clean up the english field: strip inline POS/CL markers, fall back
// to CC-CEDICT when the TSV gloss was only a POS marker (e.g. "m.[standard]").
//
// Idempotent — can re-run after extract-seed; later runs overwrite the
// derived fields but leave section/other preserved fields alone.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const jieba = require("nodejieba");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VOCAB = path.resolve(__dirname, "..", "data", "vocab.json");
const CEDICT = path.resolve(__dirname, "..", "data", "cedict.json");
const GLOSS_OVERRIDES = path.resolve(
  __dirname,
  "..",
  "data",
  "vocab-gloss-overrides.json",
);
const JIEBA_DICT = path.resolve(
  __dirname,
  "..",
  "node_modules",
  "nodejieba",
  "submodules",
  "cppjieba",
  "dict",
  "jieba.dict.utf8",
);

const CANDIDATE_TSV_DIRS = [
  process.env.HSK_3_DIR,
  path.resolve(__dirname, "..", "..", "HSK-3.0", "Scripts and data", "tsv"),
  path.resolve(
    __dirname,
    "..",
    "..",
    "..",
    "HSK-3.0",
    "Scripts and data",
    "tsv",
  ),
].filter(Boolean);
const TSV_DIR = CANDIDATE_TSV_DIRS.find((d) => fs.existsSync(d));
const LEVEL_FILES = {
  1: "HSK 1.tsv",
  2: "HSK 2.tsv",
  3: "HSK 3.tsv",
  4: "HSK 4.tsv",
  5: "HSK 5.tsv",
  6: "HSK 6.tsv",
  7: "HSK 7-9.tsv",
};

// Map jieba's ICTCLAS-style tags → short display tag
function shortTag(jiebaTag) {
  if (!jiebaTag) return undefined;
  const t = jiebaTag.toLowerCase();
  if (t === "zg") return "adj"; // status words like 很 render as adj
  const c = t[0];
  switch (c) {
    case "n":
      return "n";
    case "v":
      return "v";
    case "a":
    case "b":
      return "adj";
    case "d":
      return "adv";
    case "r":
      return "pron";
    case "m":
      return "num";
    case "q":
      return "m";
    case "p":
      return "prep";
    case "c":
      return "conj";
    case "u":
    case "y":
      return "part";
    case "t":
    case "s":
    case "f":
      return "n";
    case "i":
    case "l":
      return "idiom";
    case "e":
      return "excl";
    case "o":
      return "onom";
    case "h":
      return "pref";
    case "k":
      return "suff";
    case "j":
      return "abbr";
    default:
      return undefined;
  }
}

// Markers the TSV writes inline. Keys match a leading pattern; value is
// the normalized short tag.
const TSV_POS_PATTERNS = [
  { re: /^m\.\[[^\]]+\]/, pos: "m" },
  { re: /^det\.\s*:?/, pos: "det" },
  { re: /^particle\s*:/, pos: "part" },
  { re: /^conj\.\s*:?/, pos: "conj" },
  { re: /^v\.\s*:/, pos: "v" },
  { re: /^honorific\s*:/, pos: "n" },
  { re: /^i\.\s*:?/, pos: "idiom" },
  { re: /^abbr\.\s*:?/, pos: "abbr" },
];

// Parse a single english gloss string for an inline POS marker.
// A gloss that is only a bracketed grammar label (e.g. "[aspect]") is
// treated as empty — it carries a hint but no translation.
function parseGloss(s) {
  const trimmed = s.trim();
  for (const { re, pos } of TSV_POS_PATTERNS) {
    const m = trimmed.match(re);
    if (m) {
      const rest = trimmed.slice(m[0].length).trim().replace(/^:/, "").trim();
      return { pos, gloss: rest };
    }
  }
  if (/^\[[^\]]+\]$/.test(trimmed)) {
    return { pos: undefined, gloss: "" };
  }
  return { pos: undefined, gloss: trimmed };
}

// Strip tone marks and whitespace for pinyin equality checks. Needed
// to keep CEDICT polyphonic entries (e.g. 过 as surname "Guō") from
// being pulled in for the HSK reading (guò).
function normPinyin(s) {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, "")
    .replace(/[0-9]/g, "")
    .toLowerCase();
}

// Parse the raw TSV definition field. Returns { english, pos, classifier }.
function parseTsvDef(def) {
  const parts = def
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  let pos;
  let classifier;
  const english = [];
  for (const part of parts) {
    if (part.startsWith("CL:")) {
      const body = part.slice(3);
      // body may be "個|个[ge4]" or "個[ge4]" or "个[ge4]"
      const m = body.match(/(?:[^|]+\|)?([^|\[]+)\[([^\]]+)\]/);
      if (m) classifier = { simplified: m[1].trim(), pinyin: m[2].trim() };
      continue;
    }
    const { pos: p, gloss } = parseGloss(part);
    if (p && !pos) pos = p;
    if (gloss) english.push(gloss);
  }
  // TSV gloss lists can balloon (吃 has 29 synonyms); keep it readable.
  return { english: english.slice(0, 5), pos, classifier };
}

// --- load sources ---------------------------------------------------------

if (!TSV_DIR) {
  console.error("HSK-3.0 TSV dir not found; set HSK_3_DIR.");
  process.exit(1);
}

const vocab = JSON.parse(fs.readFileSync(VOCAB, "utf8"));
const cedict = JSON.parse(fs.readFileSync(CEDICT, "utf8"));
const glossOverrides = fs.existsSync(GLOSS_OVERRIDES)
  ? JSON.parse(fs.readFileSync(GLOSS_OVERRIDES, "utf8"))
  : {};

// Build TSV lookup keyed by (simplified + hsk_level).
const tsvBySimpLvl = new Map();
for (const [levelStr, file] of Object.entries(LEVEL_FILES)) {
  const level = Number(levelStr);
  const full = path.join(TSV_DIR, file);
  const lines = fs.readFileSync(full, "utf8").split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    const cols = line.split("\t");
    if (cols.length < 4) continue;
    const [, simplified, , definition] = cols;
    if (!simplified || !definition) continue;
    tsvBySimpLvl.set(`${simplified}|${level}`, definition);
  }
}

// Build jieba frequency ranking.
const freqLines = fs
  .readFileSync(JIEBA_DICT, "utf8")
  .split(/\r?\n/)
  .filter(Boolean);
const freqPairs = [];
for (const line of freqLines) {
  const [word, freqStr] = line.split(/\s+/);
  const f = Number(freqStr);
  if (!word || !Number.isFinite(f)) continue;
  freqPairs.push([word, f]);
}
freqPairs.sort((a, b) => b[1] - a[1]);
const freqRank = new Map();
for (let i = 0; i < freqPairs.length; i++) freqRank.set(freqPairs[i][0], i + 1);

// --- enrich ----------------------------------------------------------------

let withPos = 0;
let withClassifier = 0;
let withFreq = 0;
let backfilledFromCedict = 0;
let appliedOverrides = 0;

// A gloss list is "sparse" when its total character payload is tiny —
// e.g. just ["to"] or ["by"]. These are technically correct but give
// the learner nothing to work with, so we augment from CEDICT.
function isSparse(glosses) {
  if (!glosses || glosses.length === 0) return true;
  const total = glosses.reduce((s, g) => s + g.length, 0);
  return total < 12;
}

for (const v of vocab) {
  const raw = tsvBySimpLvl.get(`${v.simplified}|${v.hsk_level}`);
  let parsed = raw
    ? parseTsvDef(raw)
    : { english: [...(v.english ?? [])], pos: undefined, classifier: undefined };

  // Re-parse in case we only have vocab.json's already-sliced english.
  if (!raw) {
    const second = { english: [], pos: parsed.pos, classifier: parsed.classifier };
    for (const g of parsed.english) {
      const { pos: p, gloss } = parseGloss(g);
      if (p && !second.pos) second.pos = p;
      if (gloss) second.english.push(gloss);
    }
    parsed = second;
  }

  // Manual overrides take priority — used when CEDICT's primary reading
  // is wrong for this HSK sense (e.g. 过 as surname Guō vs guò particle).
  const overrideKey = `${v.simplified}|${normPinyin(v.pinyin)}`;
  const override = glossOverrides[overrideKey];
  if (override?.length) {
    parsed.english = override.slice();
    appliedOverrides += 1;
  }

  // Augment from CEDICT when the TSV gave us nothing useful ("[aspect]"
  // only) or barely anything ("to" / "by"). Pinyin-match keeps us from
  // dragging in an unrelated polyphonic reading.
  if (!override && isSparse(parsed.english)) {
    const c = cedict[v.simplified];
    const cedictPinyinOk =
      c?.pinyin && normPinyin(c.pinyin) === normPinyin(v.pinyin);
    if (c?.english?.length && cedictPinyinOk) {
      // Merge, de-duplicating by case-insensitive text.
      const seen = new Set(parsed.english.map((g) => g.toLowerCase()));
      for (const g of c.english) {
        if (!seen.has(g.toLowerCase())) {
          parsed.english.push(g);
          seen.add(g.toLowerCase());
        }
        if (parsed.english.length >= 5) break;
      }
      backfilledFromCedict += 1;
    }
  }

  // POS fallback via jieba.
  let pos = parsed.pos;
  if (!pos) {
    try {
      const tags = jieba.tag(v.simplified);
      if (tags?.[0]?.tag) pos = shortTag(tags[0].tag);
    } catch {
      /* ignore */
    }
  }

  // Write back fields (overwrite the derived ones; leave section/etc alone).
  // Strip CEDICT classifier markers (CL:個|个[ge4]) that leak through
  // when parseGloss doesn't recognize them (e.g. CEDICT backfill path,
  // or TSV-fallback for words not in the TSV).
  parsed.english = parsed.english.filter((g) => !/^CL:/.test(g));
  v.english = parsed.english.length ? parsed.english : v.english;
  if (pos) {
    v.pos = pos;
    withPos += 1;
  } else {
    delete v.pos;
  }
  if (parsed.classifier) {
    v.classifier = parsed.classifier;
    withClassifier += 1;
  } else {
    delete v.classifier;
  }
  const rank = freqRank.get(v.simplified);
  if (rank) {
    v.freq_rank = rank;
    withFreq += 1;
  } else {
    delete v.freq_rank;
  }
}

fs.writeFileSync(VOCAB, JSON.stringify(vocab, null, 2) + "\n");

console.log(`Enriched ${vocab.length} entries`);
console.log(`  with pos:        ${withPos}`);
console.log(`  with classifier: ${withClassifier}`);
console.log(`  with freq_rank:  ${withFreq}`);
console.log(`  cedict backfill: ${backfilledFromCedict}`);
console.log(`  manual override: ${appliedOverrides}`);
