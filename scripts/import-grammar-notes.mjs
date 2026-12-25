#!/usr/bin/env node
// Build the grammar points for HSK 3 and up: the official list's Chinese name
// and level, an English name and a note on how to use it, and real sentences
// found in the app's own sentence files. Names and notes are written by hand
// (or in a Claude Code session), no API.
//
//   node scripts/import-grammar-notes.mjs hsk30-grammar.csv notes.txt [more ...]
//
// hsk30-grammar.csv is the official list from github.com/ivankra/hsk30.
// One point per line, "#" starts a comment:
//   220 | 却 — but, yet | Goes after the subject … | t:却
//   260 | However: …，然而… | … | /，然而/
// The number is the list's "No". How to find its sentences, parts joined by
// " & ": t:a,b (one of these words), /regex/ on the Chinese, -/regex/ to leave
// some out. In a regex "_" is a short stretch without punctuation and "~" any
// stretch. "none" when our files have no sentence for it: the note stays.
// Rewrites data/grammar-notes.json. Set SHOW=n to print n sentences a point.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseCsv } from "./lib/csv.mjs";

const DATA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
const PER_POINT = 40;
const LONGEST_NOTE = 600;
const LONGEST_NAME = 60;
const FIRST = { 1: 1, 2: 49, 3: 131, 4: 212, 5: 288, 6: 359, 7: 426 };
const GROUPS = {
  语素: "Word parts",
  词类: "Parts of speech",
  短语: "Phrases",
  固定格式: "Construction patterns",
  句子成分: "Sentence components",
  句子的类型: "Sentence types",
  特殊表达法: "Numbers and time",
  强调的方法: "Emphasis",
  提问的方法: "Question forms",
  口语格式: "Conversational patterns",
};
const read = (name) => JSON.parse(fs.readFileSync(path.join(DATA, name), "utf8"));

const sentences = ["sentence-corpus.json", "sentences-tatoeba.json", "sentences-wiktionary.json"]
  .flatMap((name) => read(name).sentences);

const [csv, ...noteFiles] = process.argv.slice(2);
const official = new Map(parseCsv(fs.readFileSync(csv, "utf8")).map((r) => [Number(r.No), r]));

function chineseName({ Group, Category, Details, Content }) {
  const tidy = (s) => s.replace(/\s+/g, "").replace(/(?<=\p{Script=Han})\d/gu, "").replace(/^※/, "");
  const [category, details, content] = [Category, Details, Content].map(tidy);
  if (Group === "词类" || Group === "语素") return content ? `${details || category}(${content})` : details || category;
  const full = content.startsWith(details) || !/句|态/.test(details) ? content : `${details}：${content}`;
  const name = full || details || category;
  return name.length > LONGEST_NAME ? `${name.slice(0, LONGEST_NAME)}…` : name;
}

const regex = (body) =>
  new RegExp(body.replaceAll("_", "[^，。！？；：、]{1,12}").replaceAll("~", ".{1,25}?"), "u");

function parseMatch(text) {
  if (text === "none") return { test: () => false };
  const tests = text.split(" & ").map((part) => {
    if (part.startsWith("t:")) {
      const words = part.slice(2).split(",");
      return { words, test: (s) => words.some((w) => s.tok.includes(w)) };
    }
    const [, not, body] = part.match(/^(-?)\/(.+)\/$/u) ?? [];
    if (!body) throw new Error(`cannot read "${part}"`);
    const re = regex(body);
    return { test: (s) => re.test(s.zh) !== Boolean(not) };
  });
  return { words: tests.find((t) => t.words)?.words, test: (s) => tests.every((t) => t.test(s)) };
}

// Short sentences near the point's level first; with several words, take turns
// so that none is left out.
function find({ words, test }, level) {
  const cost = (s) => Math.max(0, [...s.zh].length - 14) + Math.max(0, s.lvl - level) * 4;
  const fits = sentences.filter(test).sort((a, b) => cost(a) - cost(b) || a.id.localeCompare(b.id));
  if (!words) return fits.slice(0, PER_POINT);
  const lists = words.map((w) => fits.filter((s) => s.tok.includes(w)));
  const picked = new Set();
  for (let i = 0; i < PER_POINT; i++) for (const list of lists) if (list[i]) picked.add(list[i]);
  return [...picked].slice(0, PER_POINT);
}

const points = [];
const problems = [];
const empty = [];
for (const file of noteFiles) {
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [no, label, note, match] = line.split(" | ").map((x) => x.trim());
    const row = official.get(Number(no));
    if (!row || !match) {
      problems.push(`cannot read: ${line.slice(0, 60)}`);
      continue;
    }
    if (note.length > LONGEST_NOTE) problems.push(`${no}: note over ${LONGEST_NOTE} letters`);
    const level = parseInt(row.Level, 10);
    let found = [];
    try {
      found = find(parseMatch(match), level);
    } catch (e) {
      problems.push(`${no}: ${e.message}`);
    }
    if (found.length === 0) empty.push(`${no} ${label}`);
    if (process.env.SHOW) {
      console.log(`${no} [${found.length}] ${label}\n   ${found.slice(0, Number(process.env.SHOW)).map((s) => s.zh).join(" ")}`);
    }
    points.push({
      id: `${level}-${String(Number(no) - FIRST[level] + 1).padStart(2, "0")}`,
      level,
      label,
      label_zh: chineseName(row),
      cat_en: GROUPS[row.Group],
      note,
      sentences: found.map((s) => s.id),
    });
  }
}

const seen = new Set();
for (const p of points) {
  if (seen.has(p.id)) problems.push(`${p.id} twice`);
  if (!p.cat_en) problems.push(`${p.id}: no English for its group`);
  seen.add(p.id);
}
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
points.sort((a, b) => a.level - b.level || Number(a.id.split("-")[1]) - Number(b.id.split("-")[1]));
fs.writeFileSync(path.join(DATA, "grammar-notes.json"), `[\n${points.map((p) => JSON.stringify(p)).join(",\n")}\n]\n`);
console.log(`${points.length} points`);
if (empty.length) console.log(`no sentence: ${empty.join("; ")}`);
