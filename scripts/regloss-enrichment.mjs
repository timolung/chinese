#!/usr/bin/env node
// Repair junk glosses on breakdown "meaning" components in
// data/enrichment.json from CC-CEDICT. Local, free, no API calls.
//
// Junk = "?", "kwukyel" (Korean radical names), "surname X", "variant
// of X", bare radical descriptions. Sensible glosses are left alone:
// CEDICT's first-listed sense is often no better without context
// judgment (款 "section" vs "funds" in 拨款).
// - "horse; surname" → "horse" (surname sub-senses stripped).
// - For a multi-character word whose components are its own
//   characters, the replacement uses that character's reading in the
//   word (CEDICT entry for the whole word).
// - A junk component with no usable replacement is dropped.
//
//   node scripts/regloss-enrichment.mjs          # dry run + samples
//   node scripts/regloss-enrichment.mjs --write

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanGlosses, loadCedict, pickEntry } from "./lib/cedict.mjs";
import { readEnrichment, writeEnrichment } from "./lib/enrichment-file.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const vocab = JSON.parse(readFileSync(join(REPO_ROOT, "data", "vocab.json"), "utf8"));
const write = process.argv.includes("--write");

const cedict = await loadCedict();
const enrichment = readEnrichment();

const JUNK_GLOSS = /^(\?|…|kwukyel|surname\b|variant of|old variant|radical\b|component\b)|Kangxi radical/i;
const isJunk = (g) => !g || !g.trim() || JUNK_GLOSS.test(g.trim());

// "(bound form) to walk" → "to walk"; drop long cross-reference noise.
function tidy(g) {
  return g
    .replace(/^(\((bound form|literary|coll\.|old|archaic|dialect|Tw|classical|formal)\)\s*)+/gi, "")
    .replace(/\s*\[[^\]]*\]/g, "")
    .trim();
}

// Up to two short glosses joined with "; ".
function glossFor(glyph, reading, depth = 0) {
  const entries = cedict.get(glyph);
  const e = pickEntry(entries, reading);
  if (!e) return null;
  const good = cleanGlosses(e.english)
    .flatMap((g) => g.split(/;\s*/))
    .map(tidy)
    .filter((g) => g && !isJunk(g) && !/^(abbr|CL:|see |used in|\(abbr)/i.test(g));
  if (!good.length) {
    // "variant of 乙" → gloss 乙 instead.
    const v = e.english.map((g) => g.match(/variant of (\S)/)).find(Boolean);
    return v && depth < 2 ? glossFor(v[1], null, depth + 1) : null;
  }
  return good
    .slice(0, 2)
    .map((g) => (g.length > 32 ? g.slice(0, 30).trimEnd() + "…" : g))
    .join("; ");
}

const norm = (p) => p.normalize("NFC").toLowerCase().replace(/[\s'·-]/g, "");

// Reading of each char of `word` as used in that word, if CEDICT knows it.
function charReadings(word, pinyin) {
  const chars = [...word];
  if (chars.length < 2) return null;
  const entries = cedict.get(word) ?? [];
  const want = norm(pinyin.split(",")[0]);
  const e = entries.find((x) => norm(x.pinyin) === want) ?? entries.find((x) => !x.proper) ?? entries[0];
  if (!e || e.syllables.length !== chars.length) return null;
  return new Map(chars.map((c, i) => [c, e.syllables[i]]));
}

let touched = 0, reglossed = 0, dropped = 0;
const samples = [];
for (const w of vocab) {
  const bd = enrichment[w.id];
  if (!bd?.components?.length) continue;
  const readings = charReadings(w.simplified, w.pinyin);
  // Single characters gloss in their own reading.
  const ownReading = [...w.simplified].length === 1 ? w.pinyin.split(",")[0].trim() : null;
  let changed = false;
  const next = [];
  for (const c of bd.components) {
    if (c.role !== "meaning") {
      next.push(c);
      continue;
    }
    if (!isJunk(c.gloss)) {
      // Strip "surname" sub-senses: "horse; surname" → "horse".
      const parts = c.gloss.split(/;\s*/).filter((g) => !/^surname\b/i.test(g));
      const g = parts.join("; ");
      if (g && g !== c.gloss) {
        reglossed++;
        changed = true;
        next.push({ ...c, gloss: g });
      } else next.push(c);
      continue;
    }
    const reading = readings?.get(c.glyph) ?? (c.glyph === w.simplified ? ownReading : null);
    const g = glossFor(c.glyph, reading);
    if (!g) {
      if (isJunk(c.gloss)) {
        dropped++;
        changed = true;
        continue;
      }
      next.push(c);
      continue;
    }
    if (g !== c.gloss) {
      reglossed++;
      changed = true;
    }
    next.push({ ...c, gloss: g });
  }
  if (!changed) continue;
  touched++;
  if (samples.length < 40 && (["单", "马车"].includes(w.simplified) || touched % 8 === 0)) {
    samples.push(`${w.simplified}: ${bd.components.filter((c) => c.role === "meaning").map((c) => `${c.glyph}=${c.gloss}`).join(" | ")}\n    → ${next.filter((c) => c.role === "meaning").map((c) => `${c.glyph}=${c.gloss}`).join(" | ") || "(none)"}`);
  }
  enrichment[w.id] = next.length ? { ...bd, components: next } : { ...bd, components: [] };
}
console.log(samples.join("\n"));
console.log(`${touched} entries, ${reglossed} glosses changed, ${dropped} junk components dropped ${write ? "(written)" : "(dry run)"}`);
if (write) writeEnrichment(enrichment);
