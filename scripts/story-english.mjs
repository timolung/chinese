#!/usr/bin/env node
// English for story paragraphs, in data/story-english/<story id>.json:
// { [paragraph]: English }. Keyed by the Chinese text, so editing a paragraph
// drops its English instead of leaving a wrong one. Written with Claude in
// batches of a fixed size:
//
//   next [--levels=1,2] [--books=xiyouji] [--chars=10000] > batch.txt
//     Whole stories with paragraphs still to do, numbered from 1. Exits 1 when
//     none are left.
//   save <english.txt> [--dry-run]
//     Takes the batch with its Chinese replaced by English. Saves the stories
//     without problems, lists the others and exits 1.
//   log <batch.txt> <tokens>
//     Compares what the agent used with what the batch should need, keeps it in
//     log.tsv next to the batch, and prints GO or STOP (exit 1).
//   check
//     How much is done, and problems in what is saved.

import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { budget, formatBatch, parseBatch, problemsIn, toDo, verdict } from "./lib/story-english.mjs";

const DATA = join(dirname(dirname(fileURLToPath(import.meta.url))), "data");
const OUT = join(DATA, "story-english");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const outPath = (id) => join(OUT, `${id}.json`);

const index = readJson(join(DATA, "stories.index.json"));
const paragraphsOf = (id) => {
  const s = readJson(join(DATA, "stories", `${id}.json`));
  return s.paragraphs_raw ?? s.paragraphs.map((p) => p.tokens.map((t) => t.text).join(""));
};
const englishOf = (id) => (existsSync(outPath(id)) ? readJson(outPath(id)) : {});

const [command, ...args] = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];

if (command === "next") {
  const levels = flag("levels")?.split(",").map(Number);
  const books = flag("books")?.split(",");
  let room = Number(flag("chars") ?? 10000);
  const batch = [];
  const stories = index
    .filter((s) => !levels || levels.includes(s.hsk_level))
    .filter((s) => !books || books.some((b) => s.id.startsWith(`${b}-`)))
    .sort((a, b) => a.hsk_level - b.hsk_level || a.id.localeCompare(b.id));
  for (const s of stories) {
    const zh = toDo(paragraphsOf(s.id), englishOf(s.id));
    if (zh.length === 0) continue;
    room -= zh.join("").length;
    if (room < 0 && batch.length > 0) break;
    batch.push({ id: s.id, about: `${s.book_title_en}: ${s.title_zh}`, lines: zh });
  }
  process.stdout.write(formatBatch(batch));
  console.error(`${batch.length} stories`);
  process.exitCode = batch.length ? 0 : 1;
} else if (command === "log") {
  const [file, tokens] = args;
  const path = join(dirname(file), "log.tsv");
  const expected = budget(parseBatch(readFileSync(file, "utf8")));
  const before = existsSync(path)
    ? readFileSync(path, "utf8").trim().split("\n").map((l) => Number(l.split("\t")[3]))
    : [];
  const ratio = Number(tokens) / expected;
  const say = verdict([...before, ratio]);
  appendFileSync(path, [file, tokens, expected, ratio.toFixed(2), say].join("\t") + "\n");
  console.log(`${tokens} of ${expected} tokens (${Math.round(ratio * 100)}%): ${say}`);
  process.exitCode = say === "GO" ? 0 : 1;
} else if (command === "save") {
  const file = args.find((a) => !a.startsWith("--"));
  mkdirSync(OUT, { recursive: true });
  let failed = 0;
  let saved = 0;
  for (const { id, lines } of parseBatch(readFileSync(file, "utf8"))) {
    const known = index.some((s) => s.id === id);
    const all = known ? paragraphsOf(id) : [];
    const before = known ? englishOf(id) : {};
    const zh = toDo(all, before);
    const problems = known ? problemsIn(zh, lines) : ["no such story"];
    if (problems.length > 0) {
      failed++;
      console.log(`${id}\n  ${problems.join("\n  ")}`);
      continue;
    }
    saved++;
    if (args.includes("--dry-run")) continue;
    const next = { ...before, ...Object.fromEntries(zh.map((p, i) => [p, lines[i]])) };
    // In the story's order, without paragraphs that are no longer in it.
    const out = Object.fromEntries(all.map((p) => [p, next[p]]));
    writeFileSync(outPath(id), JSON.stringify(out, null, 1) + "\n");
  }
  console.log(`${saved} stories ok, ${failed} with problems`);
  process.exitCode = failed ? 1 : 0;
} else if (command === "check") {
  const done = {};
  for (const { id, hsk_level: level } of index) {
    const zh = paragraphsOf(id);
    const en = englishOf(id);
    const has = zh.filter((p) => en[p]);
    const row = (done[level] ??= { stories: 0, finished: 0, paragraphs: 0, translated: 0 });
    row.stories++;
    row.paragraphs += new Set(zh).size;
    row.translated += new Set(has).size;
    if (toDo(zh, en).length === 0) row.finished++;
    const problems = problemsIn(has, has.map((p) => en[p]));
    if (problems.length > 0) console.log(`${id}\n  ${problems.join("\n  ")}`);
  }
  console.table(done);
} else {
  console.error("usage: story-english.mjs next | save <file> | log <batch> <tokens> | check");
  process.exitCode = 2;
}
