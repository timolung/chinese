#!/usr/bin/env node
// Add written hooks to words of two or more characters, and fix what each
// character means in that word (占 is "occupy" in 占有, not "to divine").
// Written by hand (or in a Claude Code session), no API.
//
//   node scripts/import-word-hooks.mjs hooks.txt [more.txt ...]
//
// Lines: word | hook. An "@" stands for the word's next character, and the
// text before it is what that character means here, "_" for a space in it:
//   占有 | take_up@ and have@   ->   Take up (占) and have (有).
// "@有" names the character when the order is different. A line that starts
// with "~" is a word borrowed for its sound: 摩托 | ~"Motor", by sound.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readEnrichment, writeEnrichment } from "./lib/enrichment-file.mjs";

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const LONGEST = 150;
const SOUND = "only the sound here";
const isHan = (c) => /\p{Script=Han}/u.test(c);

const vocab = JSON.parse(fs.readFileSync(path.join(DATA, "vocab.json"), "utf8"));
const enrichment = readEnrichment();
const wordsOf = Map.groupBy(vocab.filter((v) => [...v.simplified].length > 1), (v) => v.simplified);

// { hook, means: Map(character -> its meaning in this word) }
function parse(word, text) {
  const chars = [...word].filter(isHan);
  const means = new Map();
  if (text.startsWith("~")) {
    for (const c of chars) means.set(c, SOUND);
    return { hook: text.slice(1).trim(), means };
  }
  const used = chars.map(() => false);
  const hook = text.replace(/([^\s@(]+)@(\p{Script=Han})?/gu, (_, said, named) => {
    const at = chars.findIndex((c, i) => !used[i] && (!named || c === named));
    if (at < 0) throw new Error(`"${said}@" matches no character`);
    used[at] = true;
    const char = chars[at];
    const meaning = said.replaceAll("_", " ");
    if (!means.has(char)) means.set(char, meaning.replace(/^["']|["']$/g, ""));
    return `${meaning} (${char})`;
  });
  const missing = chars.filter((c, i) => !used[i] && !means.has(c));
  if (missing.length) throw new Error(`says nothing about ${missing.join("")}`);
  return { hook, means };
}

const stems = (s) =>
  s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2)
    .map((w) => w.replace(/(ing|ed|es|s|e|y)$/, "").slice(0, 5));

// The dictionary's meanings stay when one already says the same; that one
// goes first.
function gloss(before, meaning) {
  const wanted = stems(meaning);
  const senses = (before ?? "").split("; ");
  const same = senses.findIndex((sense) => stems(sense).some((s) => wanted.includes(s)));
  return same < 0 ? meaning : [senses[same], ...senses.toSpliced(same, 1)].join("; ");
}

let done = 0;
let fixed = 0;
let bad = 0;
for (const file of process.argv.slice(2)) {
  for (const line of fs.readFileSync(file, "utf8").split("\n").filter(Boolean)) {
    const [word, text] = line.split("|").map((s) => s.trim());
    try {
      const rows = wordsOf.get(word);
      if (!rows) throw new Error("not in the word list");
      const { hook, means } = parse(word, text ?? "");
      if (!hook || hook.length > LONGEST) throw new Error(`hook has ${hook.length} letters`);
      const sentence = hook[0].toUpperCase() + hook.slice(1) + (/[.!?]["')]?$/.test(hook) ? "" : ".");
      for (const { id } of rows) {
        const before = enrichment[id]?.components ?? [];
        const components = [...word].filter(isHan).map((glyph) => {
          const old = before.find((c) => c.glyph === glyph)?.gloss;
          const now = gloss(old, means.get(glyph));
          if (now !== old) fixed++;
          return { role: "meaning", glyph, gloss: now };
        });
        enrichment[id] = { ...enrichment[id], kind: "compound-meaning", components, hook: sentence };
      }
      done++;
    } catch (e) {
      bad++;
      console.log(`${word}: ${e.message}`);
    }
  }
}
// The same word listed again at another level: same hook.
for (const rows of wordsOf.values()) {
  const first = rows.map((v) => enrichment[v.id]).find((b) => b?.hook);
  if (first) for (const { id } of rows) if (!enrichment[id]?.hook) enrichment[id] = first;
}

writeEnrichment(enrichment);
const left = vocab.filter((v) => !enrichment[v.id]?.hook).length;
console.log(`${done} hooks added, ${fixed} part meanings changed, ${bad} refused; ${left} words without a hook`);
if (bad) process.exitCode = 1;
