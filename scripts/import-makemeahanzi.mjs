#!/usr/bin/env node
// Fill data/enrichment.json component breakdowns from Make Me a Hanzi
// decomposition data. No API calls; updates the file in place.
//
// Source: https://github.com/skishore/makemeahanzi (MIT) cloned to
//   ~/.cache/makemeahanzi/dictionary.txt (override with MMAH_DIR env).
//
// An entry is a "stub" when it has no hook and no note — nothing
// human/LLM-written worth preserving, so it is rebuilt from scratch.
//
// Per vocab entry:
//   - Existing REAL entry (has hook or note): replace `components` with
//     freshly-derived ones if MMaH has data; keep kind/hook/note. If
//     MMaH has no data, leave it untouched.
//   - Missing entry or stub: kind inferred from MMaH etymology.type
//     (multi-character words → "compound-meaning"), components from
//     MMaH, no hook/note. No MMaH data → kind "uncertain", no components.
//
// Flags:
//   --levels=4,5,6,7   restrict to hsk_level values (default: all)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readEnrichment, writeEnrichment } from "./lib/enrichment-file.mjs";
import { loadMmah, mapKind, partsOf, shortGloss } from "./lib/mmah.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VOCAB = path.resolve(ROOT, "data", "vocab.json");

let levels = null;
for (const a of process.argv.slice(2)) {
  if (a.startsWith("--levels=")) {
    levels = new Set(
      a
        .slice("--levels=".length)
        .split(",")
        .map((s) => Number(s.trim()))
        .filter(Number.isFinite),
    );
  }
}

const mmah = loadMmah();
console.log(`Loaded ${mmah.size} MMaH entries.`);

// Build the components[] array for a single character by looking up
// its MMaH entry and decomposing. For pictophonetic chars, the
// phonetic/semantic hints let us assign component roles correctly.
function componentsForSingleChar(ch) {
  const entry = mmah.get(ch);
  if (!entry) return null;
  const parts = partsOf(entry.decomposition);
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
      const subPinyin = sub?.pinyin?.[0];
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

const vocab = JSON.parse(fs.readFileSync(VOCAB, "utf8"));
const rows = levels ? vocab.filter((v) => levels.has(v.hsk_level)) : vocab;
const enrichment = readEnrichment();

let realUpdated = 0;
let realUntouched = 0;
let stubFromMmah = 0;
let stubEmpty = 0;

function isStub(prior) {
  if (!prior || typeof prior !== "object") return true;
  const real = (v) => {
    const t = String(v ?? "").trim();
    return t !== "" && t !== "N/A";
  };
  return !real(prior.hook) && !real(prior.note);
}

for (const v of rows) {
  const prior = enrichment[v.id];
  const mmahRes = buildFromMmah(v);
  if (prior && !isStub(prior)) {
    if (mmahRes) {
      enrichment[v.id] = { ...prior, components: mmahRes.components };
      realUpdated++;
    } else {
      realUntouched++;
    }
  } else if (mmahRes) {
    enrichment[v.id] = { kind: mmahRes.kind, components: mmahRes.components };
    stubFromMmah++;
  } else {
    enrichment[v.id] = { kind: "uncertain", components: [] };
    stubEmpty++;
  }
}

const total = writeEnrichment(enrichment);
console.log(`Processed ${rows.length} vocab rows; data/enrichment.json has ${total} entries:`);
console.log(`  real enrichment, components swapped: ${realUpdated}`);
console.log(`  real enrichment, untouched (no MMaH data): ${realUntouched}`);
console.log(`  stub/new, built from MMaH: ${stubFromMmah}`);
console.log(`  stub/new, empty (no MMaH data): ${stubEmpty}`);
