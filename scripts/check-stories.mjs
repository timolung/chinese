#!/usr/bin/env node
// Checks the stories written for this app (BOOKS, in data/stories) against the
// lessons they are meant to close.
//   node scripts/check-stories.mjs [book] [chapter ...]
//
// Lessons teach five words at a time in learnOrder. Chapter n is written for
// ten of them, starting at the 5(n-1)th word of the book's HSK level (or of the
// lesson it starts from), so any five words learned together are in one
// chapter, and every word is in two. A
// chapter should use each of its ten words three times or more, and hardly any
// word that comes later: the reader hasn't learned those.

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tokenizeChinese } from "./lib/tokenize-chinese.mjs";
import { levelOf, positionOf, vocabWords, words } from "./lib/vocab-words.mjs";

const STORIES = join(dirname(dirname(fileURLToPath(import.meta.url))), "data", "stories");
// length: words in a chapter; from: the lesson of the level chapter 1 starts at.
const BOOKS = {
  "laojie-hsk3": { level: 3, length: [350, 600] },
  "baishui-hsk4": { level: 4, length: [450, 800] },
  "shenshu-hsk5": { level: 5, length: [500, 900] },
  "jiguanlou-hsk6": { level: 6, length: [600, 1000] },
  "zhenshi-hsk7": { level: 7, length: [600, 1100] },
  "youtong-hsk7": { level: 7, length: [600, 1100], from: 16 },
  "zhenshi2-hsk7": { level: 7, length: [600, 1100], from: 26 },
};
const STEP = 5;
const TARGETS = 10;
const MIN_USES = 3;
const MIN_KNOWN = 0.95; // most of the rest are transparent (大楼, 慢慢)

// Known words that vocab.json lists only in another form.
const SAME_AS = { 玩: "玩儿" };

const onlyBook = process.argv.slice(2).find((a) => a in BOOKS);
const onlyChapters = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
let failed = 0;
for (const file of readdirSync(STORIES).sort()) {
  const [, book, n] = file.match(/^(.+)-ch(\d+)\.json$/) ?? [];
  const chapter = Number(n);
  if (!(book in BOOKS) || (onlyBook && book !== onlyBook)) continue;
  if (onlyChapters.length && !onlyChapters.includes(chapter)) continue;
  const { level, length, from = 1 } = BOOKS[book];
  const story = JSON.parse(readFileSync(join(STORIES, file), "utf8"));
  const text = story.paragraphs_raw.join("\n");

  const start = words.findIndex((w) => levelOf(w) === level) + STEP * (from + chapter - 2);
  const targets = words.slice(start, start + TARGETS);
  const tokens = vocabWords(text);
  const later = tokens.filter((t) => positionOf(SAME_AS[t] ?? t) >= start + TARGETS);
  const known = 1 - later.length / tokens.length;
  const uses = (w) => tokens.filter((t) => t === w).length;
  const rare = targets.filter((w) => uses(w) < MIN_USES);
  // rebuild-stories-index.mjs leaves some pairs whole (一所, 各地), and the app
  // picks a lesson's story from what it finds.
  const appTokens = tokenizeChinese(text).filter((t) => t.kind === "word");
  const found = new Set(appTokens.map((t) => t.text));
  const missed = targets.filter((w) => !found.has(w));

  const problems = [];
  if (known < MIN_KNOWN) problems.push(`only ${(known * 100).toFixed(1)}% known`);
  if (rare.length) problems.push(`too few: ${rare.map((w) => `${w} ${uses(w)}`).join(", ")}`);
  if (missed.length) problems.push(`never on its own: ${missed.join(" ")}`);
  if (tokens.length < length[0] || tokens.length > length[1]) problems.push(`${tokens.length} words`);
  // Shown at the top of the story; the index works out its own.
  if (story.word_count !== appTokens.length) problems.push(`word_count should be ${appTokens.length}`);
  if (problems.length) failed++;
  const counted = [...new Set(later)].map((w) => `${w}(${levelOf(w) ?? "-"})`).join(" ");
  console.log(
    `${problems.length ? "x" : "ok"} ${book} ch${chapter} ${story.title_zh}: ${tokens.length} words, ` +
      `${(known * 100).toFixed(1)}% known${counted ? `, later words: ${counted}` : ""}` +
      (problems.length ? `\n   ${problems.join("; ")}` : ""),
  );
}
process.exitCode = failed ? 1 : 0;
