#!/usr/bin/env node
// Add written memory hooks to single characters. The parts come from Make Me
// a Hanzi; the hooks are written by hand (or in a Claude Code session) and
// kept only if every part they name is really in the character.
//
//   node scripts/import-char-hooks.mjs hooks.txt [more.txt ...]
//
// Lines: character | hook [| parts [| note]]. "parts" replaces Make Me a
// Hanzi's where they are wrong: "亻=person; 寺~sì" (= meaning, ~ sound), or
// "-" for a picture that has none. A character that is an HSK word gets its
// hook in data/enrichment.json, any other in data/char-breakdowns.json.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readEnrichment, writeEnrichment, normalizeBreakdown } from "./lib/enrichment-file.mjs";
import { charBreakdown, loadMmah, soundMatch } from "./lib/mmah.mjs";

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
const OUT = path.join(DATA, "char-breakdowns.json");
const LONGEST = 150;

const mmah = loadMmah();
const vocab = readJson("vocab.json");
const gloss = readJson("char-gloss.json");
const enrichment = readEnrichment();
const others = fs.existsSync(OUT) ? readJson("char-breakdowns.json") : {};
const wordsOf = Map.groupBy(vocab.filter((v) => [...v.simplified].length === 1), (v) => v.simplified);

function parseParts(text, pinyin) {
  if (text === "-") return [];
  return text.split(";").map((part) => {
    const [, glyph, sign, value] = part.trim().match(/^(\S)([=~])(.+)$/u) ?? [];
    if (!glyph) throw new Error(`can't read the part "${part}"`);
    return sign === "="
      ? { role: "meaning", glyph, gloss: value.replaceAll(",", ";") }
      : { role: "sound", glyph, pinyin: value, match: soundMatch(value, pinyin) };
  });
}

let bad = 0;
let done = 0;
for (const file of process.argv.slice(2)) {
  for (const line of fs.readFileSync(file, "utf8").split("\n").filter(Boolean)) {
    const [char, hook, parts, note] = line.split("|").map((s) => s.trim());
    try {
      const words = wordsOf.get(char) ?? [];
      const pinyin = words[0]?.pinyin ?? gloss[char]?.pinyin ?? mmah.get(char)?.pinyin[0];
      if (!pinyin) throw new Error("no reading");
      if (!hook || hook.length > LONGEST) throw new Error(`hook has ${hook?.length ?? 0} letters`);
      const breakdown = charBreakdown(mmah, char, pinyin);
      if (parts) breakdown.components = parseParts(parts, pinyin);
      // Phones have no font for the rarest parts and would show a gap.
      const noFont = breakdown.components.filter((c) => c.glyph.codePointAt(0) > 0xffff);
      if (noFont.length) throw new Error(`${noFont.map((c) => c.glyph).join("")} has no font on most phones, say it in the note`);
      const sounds = breakdown.components.filter((c) => c.role === "sound");
      if (parts) breakdown.kind = sounds.length ? "compound-sound" : breakdown.kind === "compound-sound" ? "compound-meaning" : breakdown.kind;
      const known = new Set([char, ...breakdown.components.map((c) => c.glyph), ...(mmah.get(char)?.decomposition ?? "")]);
      const strange = [...hook].filter((c) => /[\p{Script=Han}⺀-⿟]/u.test(c) && !known.has(c));
      if (strange.length) throw new Error(`names ${strange.join("")}, not a part of it`);
      const full = normalizeBreakdown({ ...breakdown, hook, note });
      if (words.length) for (const w of words) enrichment[w.id] = full;
      else others[char] = full;
      done++;
    } catch (e) {
      bad++;
      console.log(`${char}: ${e.message}`);
    }
  }
}
// The same character listed again at a later level: same hook.
for (const words of wordsOf.values()) {
  const first = words.map((w) => enrichment[w.id]).find((b) => b?.hook);
  if (first) for (const w of words) if (!enrichment[w.id]?.hook) enrichment[w.id] = first;
}

writeEnrichment(enrichment);
const lines = Object.keys(others).sort().map((c) => `${JSON.stringify(c)}:${JSON.stringify(others[c])}`);
fs.writeFileSync(OUT, `{\n${lines.join(",\n")}\n}\n`);
console.log(`${done} hooks added, ${bad} refused; ${lines.length} characters in char-breakdowns.json`);
if (bad) process.exitCode = 1;
