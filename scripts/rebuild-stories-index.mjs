#!/usr/bin/env node
// Rebuild data/stories.index.json from the contents of data/stories/*.
//
// Author workflow: drop a file at data/stories/<id>.json with
//   { id, title_zh, title_en, book_id, book_title_zh, book_title_en,
//     hsk_level, section, source, source_ref, title_raw, paragraphs_raw }
// Then `npm run build` (or `npm run dev`) — this script runs
// automatically via the pre-hook and refreshes the index.
//
// Legacy stories (with pre-tokenized `paragraphs`/`title_tokens`) are
// handled by reconstructing their raw text, so the script works as a
// one-shot migration too.
//
// Also writes data/story-words.json: { storyId: { vocabId: count } },
// used to match a lesson's words to a story, and data/story-chars.json:
// { storyId: "的12一5人" } (each character and its count, left out when 1),
// used to work out how much of a story you can read.

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tokenizeChinese } from "./lib/tokenize-chinese.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const STORIES_DIR = join(REPO_ROOT, "data", "stories");
const INDEX_PATH = join(REPO_ROOT, "data", "stories.index.json");
const WORDS_PATH = join(REPO_ROOT, "data", "story-words.json");
const CHARS_PATH = join(REPO_ROOT, "data", "story-chars.json");

const readData = (name) => JSON.parse(readFileSync(join(REPO_ROOT, "data", name), "utf8"));
const FIRST_LESSONS = readData("first-lessons.json");
const wordId = new Map(readData("vocab.json").map((v) => [v.simplified, v.id]).reverse());

function rawTitle(story) {
  if (typeof story.title_raw === "string") return story.title_raw;
  if (Array.isArray(story.title_tokens))
    return story.title_tokens.map((t) => t.text).join("");
  return story.title_zh ?? "";
}

function rawParagraphs(story) {
  if (Array.isArray(story.paragraphs_raw)) return story.paragraphs_raw;
  if (Array.isArray(story.paragraphs))
    return story.paragraphs.map((p) =>
      p.tokens.map((t) => t.text).join(""),
    );
  return [];
}

function wordTokens(story) {
  return tokenizeChinese(rawParagraphs(story).join("\n")).filter(
    (t) => t.kind === "word",
  );
}

function vocabCounts(words) {
  const counts = {};
  for (const { vocab_id } of words)
    if (vocab_id) counts[vocab_id] = (counts[vocab_id] ?? 0) + 1;
  return counts;
}

// 你好 and 六十七 are split as one word. The stories of the first lessons are written
// for the five words of theirs, so those count inside a longer one too.
function addLessonWords(story, counts) {
  const n = story.id.match(/^haohao-hsk1-ch(\d+)$/)?.[1];
  if (!n) return;
  const text = rawParagraphs(story).join("\n");
  for (const word of FIRST_LESSONS[n - 1].words) {
    const id = wordId.get(word);
    counts[id] ??= text.split(word).length - 1;
  }
}

function charCounts(story) {
  const counts = new Map();
  for (const c of rawParagraphs(story).join("").match(/\p{Script=Han}/gu) ?? [])
    counts.set(c, (counts.get(c) ?? 0) + 1);
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([c, n]) => (n > 1 ? c + n : c))
    .join("");
}

function indexEntry(story, words) {
  const word_count = words.length;
  // "Out of level" = outside the HSK goal (vocab.json). CEDICT-only
  // matches still count as out-of-level: they aren't tracked by SM-2
  // and the user can't mark them known.
  const outOfLevel = words.filter((t) => !t.vocab_id).length;
  const out_of_level_pct = word_count > 0 ? outOfLevel / word_count : 0;

  return {
    id: story.id,
    title_zh: story.title_zh,
    title_en: story.title_en ?? null,
    book_id: story.book_id,
    book_title_zh: story.book_title_zh,
    book_title_en: story.book_title_en ?? null,
    hsk_level: story.hsk_level,
    section: story.section,
    source: story.source,
    source_ref: story.source_ref,
    word_count,
    out_of_level_pct: Math.round(out_of_level_pct * 10000) / 10000,
  };
}

function main() {
  const files = readdirSync(STORIES_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();
  const entries = [];
  const storyWords = {};
  const storyChars = {};
  const started = Date.now();
  for (const f of files) {
    const story = JSON.parse(readFileSync(join(STORIES_DIR, f), "utf8"));
    if (!story.id) {
      console.warn(`skip ${f}: missing id`);
      continue;
    }
    const words = wordTokens(story);
    entries.push(indexEntry(story, words));
    storyWords[story.id] = vocabCounts(words);
    addLessonWords(story, storyWords[story.id]);
    storyChars[story.id] = charCounts(story);
  }
  entries.sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(INDEX_PATH, JSON.stringify(entries, null, 2) + "\n");
  writeFileSync(WORDS_PATH, JSON.stringify(storyWords) + "\n");
  writeFileSync(CHARS_PATH, JSON.stringify(storyChars) + "\n");
  const ms = Date.now() - started;
  console.log(`stories.index: ${entries.length} entries · ${ms}ms`);
}

main();
