#!/usr/bin/env node
// Build enrichment-sheet rows from Make Me a Hanzi decomposition data.
// No API calls. Emits a TSV to paste into the `enrichment` sheet.
//
// Source: https://github.com/skishore/makemeahanzi (MIT) cloned to
//   ~/.cache/makemeahanzi/dictionary.txt (override with MMAH_DIR env).
//
// Behavior per vocab entry:
// A prior enrichment row is treated as a "stub" when its hook and
// note are both "N/A" — stubs carry no human/LLM content worth
// preserving, so we rebuild them from scratch.
//
// Behavior per vocab entry:
//   - If an existing REAL row (hook/note are not both "N/A"):
//     * Parse its breakdown_json, replace `components` with freshly-
//       derived ones (if MMaH has data). Preserve `kind`, `hook`, `note`
//       verbatim. Reason: the hook/note are hand-tuned LLM output and
//       the kind tag represents an earlier judgment.
//     * If MMaH has no data, leave the existing row entirely untouched.
//   - If no existing row OR an existing stub (HSK 4-9):
//     * Build a new breakdown: kind inferred from MMaH etymology.type
//       (multi-character words → "compound-meaning"); components from
//       MMaH; hook + note = "N/A".
//     * If MMaH has no data at all → emit the all-N/A stub (same
//       shape as scripts/export-vocab-tsv.mjs produces).
//
// Flags:
//   --out=path.tsv     override output path (default vocab-export-mmah.tsv)
//   --no-fetch         skip the sheet GET; treat every vocab row as new
//   --levels=4,5,6,7   restrict to hsk_level values (default: all)

import fs from "node:fs";
import path from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VOCAB = path.resolve(ROOT, "data", "vocab.json");
const MMAH_DIR =
  process.env.MMAH_DIR ?? path.join(homedir(), ".cache", "makemeahanzi");
const MMAH_DICT = path.join(MMAH_DIR, "dictionary.txt");
const DEFAULT_OUT = path.resolve(ROOT, "vocab-export-mmah.tsv");

let outPath = DEFAULT_OUT;
let levels = null;
let fetchSheet = true;
for (const a of process.argv.slice(2)) {
  if (a === "--no-fetch") fetchSheet = false;
  else if (a.startsWith("--out=")) outPath = path.resolve(a.slice("--out=".length));
  else if (a.startsWith("--levels=")) {
    levels = new Set(
      a
        .slice("--levels=".length)
        .split(",")
        .map((s) => Number(s.trim()))
        .filter(Number.isFinite),
    );
  }
}

// Load .env.local without a dep — mirrors scripts/enrich-batch.mjs.
function loadEnv() {
  const p = path.resolve(ROOT, ".env.local");
  if (!fs.existsSync(p)) return;
  const text = fs.readFileSync(p, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    if (!(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
loadEnv();

if (!fs.existsSync(MMAH_DICT)) {
  console.error(`Make Me a Hanzi dictionary not found at ${MMAH_DICT}`);
  console.error("Clone it with:");
  console.error(
    "  git clone --depth 1 https://github.com/skishore/makemeahanzi.git ~/.cache/makemeahanzi",
  );
  process.exit(1);
}

// IDS layout operators (U+2FF0–U+2FFF) + the unknown-component marker.
function isIdsOperator(ch) {
  const cp = ch.codePointAt(0);
  return cp >= 0x2ff0 && cp <= 0x2fff;
}
function isPlaceholder(ch) {
  return ch === "？" || ch === "?";
}

function decomposeChars(decomposition) {
  if (!decomposition) return [];
  const out = [];
  for (const ch of decomposition) {
    if (isIdsOperator(ch)) continue;
    if (isPlaceholder(ch)) continue;
    out.push(ch);
  }
  return out;
}

// First 1-2 definitions, semicolon-separated — keeps the sheet cell
// readable without dropping the leading sense.
function shortGloss(definition) {
  if (!definition) return "";
  const parts = definition
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.slice(0, 2).join("; ");
}

function firstPinyin(entry) {
  const p = entry?.pinyin;
  if (Array.isArray(p) && p.length > 0) return String(p[0]);
  return "";
}

// MMaH etymology.type → our Breakdown.kind.
function mapKind(etymType) {
  if (etymType === "pictographic") return "picto";
  if (etymType === "ideographic") return "compound-meaning";
  if (etymType === "pictophonetic") return "compound-sound";
  return "uncertain";
}

const mmah = new Map();
{
  const lines = fs.readFileSync(MMAH_DICT, "utf8").split(/\r?\n/);
  for (const line of lines) {
    if (!line) continue;
    try {
      const obj = JSON.parse(line);
      if (obj.character) mmah.set(obj.character, obj);
    } catch {
      /* skip malformed lines */
    }
  }
}
console.log(`Loaded ${mmah.size} MMaH entries.`);

async function fetchExisting() {
  const url = process.env.VITE_SHEETS_URL;
  if (!url) {
    console.log("VITE_SHEETS_URL not set — skipping sheet fetch.");
    return new Map();
  }
  try {
    const resp = await fetch(`${url}?action=enrichment`);
    const body = await resp.json();
    if (!body?.ok) throw new Error(body?.error ?? "GET enrichment failed");
    const map = new Map();
    for (const [id, row] of Object.entries(body.data)) map.set(id, row);
    console.log(`Fetched ${map.size} existing enrichment rows from sheet.`);
    return map;
  } catch (err) {
    console.warn(
      `Sheet fetch failed (${err.message}). Continuing without existing rows.`,
    );
    return new Map();
  }
}

// Build the components[] array for a single character by looking up
// its MMaH entry and decomposing. For pictophonetic chars, the
// phonetic/semantic hints let us assign component roles correctly.
function componentsForSingleChar(ch) {
  const entry = mmah.get(ch);
  if (!entry) return null;
  const parts = decomposeChars(entry.decomposition);
  if (parts.length === 0) return null;
  const etymType = entry.etymology?.type;
  const phonetic =
    etymType === "pictophonetic" ? entry.etymology?.phonetic : null;
  const components = [];
  for (const g of parts) {
    const sub = mmah.get(g);
    const gloss = shortGloss(sub?.definition);
    // Pictophonetic: tag the phonetic component with role:"sound".
    if (phonetic && g === phonetic) {
      const subPinyin = firstPinyin(sub);
      components.push({
        role: "sound",
        glyph: g,
        pinyin: subPinyin || "unknown",
        // Without a careful initials/finals comparison we can't
        // honestly claim "exact" — "approx" is the defensive label.
        match: "approx",
      });
    } else {
      components.push({ role: "meaning", glyph: g, gloss: gloss || "?" });
    }
  }
  return { components, kind: mapKind(etymType) };
}

// Multi-character word: one component per character, each component
// glyph + gloss = the character and its first MMaH definition.
// Returns null if NONE of the characters are in MMaH.
function componentsForMultiChar(word) {
  const components = [];
  let anyFound = false;
  for (const ch of word) {
    const entry = mmah.get(ch);
    if (entry) anyFound = true;
    const gloss = shortGloss(entry?.definition);
    components.push({ role: "meaning", glyph: ch, gloss: gloss || "?" });
  }
  if (!anyFound) return null;
  return { components, kind: "compound-meaning" };
}

function buildFromMmah(v) {
  const chars = [...v.simplified];
  if (chars.length === 1) return componentsForSingleChar(chars[0]);
  return componentsForMultiChar(v.simplified);
}

const STUB_UPDATED_AT = "1970-01-01T00:00:00.000Z";
const ALL_NA_STUB = {
  kind: "uncertain",
  components: [],
  hook: "N/A",
  note: "N/A",
};

function clean(v) {
  return String(v ?? "").replace(/[\t\r\n]+/g, " ");
}

const vocab = JSON.parse(fs.readFileSync(VOCAB, "utf8"));
const rows = levels ? vocab.filter((v) => levels.has(v.hsk_level)) : vocab;
const existing = fetchSheet ? await fetchExisting() : new Map();

const header = ["id", "breakdown_json", "updated_at"].join("\t");
const outLines = [header];

let realUpdated = 0;
let realUntouched = 0;
let stubFromMmah = 0;
let stubAllNa = 0;

function isStub(prior) {
  // Stub := the user pasted a placeholder row with no real hook/note.
  // Also treat obviously-empty entries the same way.
  if (!prior || typeof prior !== "object") return true;
  const hook = String(prior.hook ?? "").trim();
  const note = String(prior.note ?? "").trim();
  return hook === "N/A" && (note === "N/A" || note === "");
}

for (const v of rows) {
  const row = existing.get(v.id);
  const mmahRes = buildFromMmah(v);

  let prior = null;
  if (row && row.breakdown_json) {
    try {
      prior =
        typeof row.breakdown_json === "string"
          ? JSON.parse(row.breakdown_json)
          : row.breakdown_json;
    } catch {
      prior = null;
    }
  }

  let breakdown;
  let updated;

  const priorIsReal = prior && !isStub(prior);
  if (priorIsReal) {
    if (!mmahRes) {
      // Real enrichment + no MMaH data → leave entirely alone.
      breakdown = JSON.stringify(prior);
      updated = row.updated_at ?? "";
      realUntouched++;
    } else {
      // Real enrichment + MMaH data → swap components only.
      const merged = { ...prior, components: mmahRes.components };
      breakdown = JSON.stringify(merged);
      updated = new Date().toISOString();
      realUpdated++;
    }
  } else if (mmahRes) {
    breakdown = JSON.stringify({
      kind: mmahRes.kind,
      components: mmahRes.components,
      hook: "N/A",
      note: "N/A",
    });
    updated = STUB_UPDATED_AT;
    stubFromMmah++;
  } else {
    breakdown = JSON.stringify(ALL_NA_STUB);
    updated = STUB_UPDATED_AT;
    stubAllNa++;
  }

  outLines.push([clean(v.id), clean(breakdown), clean(updated)].join("\t"));
}

fs.writeFileSync(outPath, outLines.join("\n") + "\n");
console.log(
  `Wrote ${rows.length} rows to ${path.relative(process.cwd(), outPath)}:`,
);
console.log(`  real enrichment, components swapped: ${realUpdated}`);
console.log(`  real enrichment, untouched (no MMaH data): ${realUntouched}`);
console.log(`  stub/new, built from MMaH: ${stubFromMmah}`);
console.log(`  stub/new, all-N/A (no MMaH data): ${stubAllNa}`);
