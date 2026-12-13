#!/usr/bin/env node
// Import graded-readers chapters into data/stories/*.json + data/stories.index.json.
//
// Source: https://github.com/lbm364dl/graded-readers cloned to
//   ~/.cache/graded-readers/
// Reads: output/chinese/<book>/metadata.json and hsk<N>_<book>.md
// Writes: data/stories/<book>-hsk<N>-ch<K>.json + updated index.
//
// Flags:
//   --only-hsk=1,2         comma list; default "1,2,3"
//   --limit=N              cap total stories imported
//   --dry-run              print counts/coverage, don't write
//   --clean                remove data/stories/ before running
//   --cache-dir=PATH       override ~/.cache/graded-readers
//
// Section is inferred from the majority section tag of vocab words
// used in the story. Falls back to "stories" if nothing matches.

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { summarizeCoverage, tokenizeChinese } from "./lib/tokenize-chinese.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const VOCAB_JSON = join(REPO_ROOT, "data", "vocab.json");
const STORIES_DIR = join(REPO_ROOT, "data", "stories");
const INDEX_PATH = join(REPO_ROOT, "data", "stories.index.json");
const DEFAULT_CACHE = join(homedir(), ".cache", "graded-readers");

function parseArgs(argv) {
  const opts = {
    onlyHsk: new Set([1, 2, 3]),
    limit: Infinity,
    dryRun: false,
    clean: false,
    cacheDir: DEFAULT_CACHE,
  };
  for (const a of argv) {
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--clean") opts.clean = true;
    else if (a.startsWith("--only-hsk=")) {
      const levels = a
        .slice("--only-hsk=".length)
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => [1, 2, 3].includes(n));
      opts.onlyHsk = new Set(levels);
    } else if (a.startsWith("--limit=")) {
      opts.limit = Number(a.slice("--limit=".length));
    } else if (a.startsWith("--cache-dir=")) {
      opts.cacheDir = a.slice("--cache-dir=".length);
    }
  }
  return opts;
}

function buildVocabSectionMap() {
  const vocab = JSON.parse(readFileSync(VOCAB_JSON, "utf8"));
  const sectionById = new Map();
  const hskById = new Map();
  for (const v of vocab) {
    if (v.section) sectionById.set(v.id, v.section);
    hskById.set(v.id, v.hsk_level);
  }
  return { sectionById, hskById };
}

// These sections are structural, not thematic — every text uses them.
// Filtering them out of inference lets the actual topic rise.
const STRUCTURAL_SECTIONS = new Set([
  "function-words",
  "classifiers",
  "pronouns",
  "numbers",
  "greetings",
]);

function inferSection(tokens, sectionById) {
  const counts = new Map();
  for (const t of tokens) {
    if (!t.vocab_id) continue;
    const s = sectionById.get(t.vocab_id);
    if (!s) continue;
    if (STRUCTURAL_SECTIONS.has(s)) continue;
    counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  if (counts.size === 0) return "stories";
  let best = null;
  let bestN = 0;
  for (const [s, n] of counts) {
    if (n > bestN) {
      best = s;
      bestN = n;
    }
  }
  return best ?? "stories";
}

// Split a hsk<N>_<book>.md file into chapters. Chapters start at a
// `## ` heading. Preamble (before the first `##`) is dropped.
function splitChapters(markdown) {
  const parts = markdown.split(/\n## /);
  if (parts.length < 2) return [];
  // parts[0] is anything before the first "## " (preamble). Drop it.
  const out = [];
  for (let i = 1; i < parts.length; i++) {
    const chunk = parts[i];
    const newlineIdx = chunk.indexOf("\n");
    const title = newlineIdx === -1 ? chunk : chunk.slice(0, newlineIdx);
    const body = newlineIdx === -1 ? "" : chunk.slice(newlineIdx + 1);
    out.push({ title: title.trim(), body });
  }
  return out;
}

// Title lines use one of these separators between zh and en:
//   "第一章 · 三个好朋友"                    (just zh, no en)
//   "守株待兔 · Wait by a Tree for a Rabbit" (zh · en)
//   "1. 静夜思 — 李白"                        (number. zh — subtitle)
//   "1. 学习 (Learning)"                      (number. zh (en))
function parseTitle(raw) {
  let s = raw.replace(/^\d+\.\s*/, "").trim();
  const parens = s.match(/^(.+?)\s*\((.+?)\)\s*$/);
  if (parens) return { zh: parens[1].trim(), en: parens[2].trim() };
  const dot = s.split(" · ");
  if (dot.length >= 2) return { zh: dot[0].trim(), en: dot.slice(1).join(" · ").trim() };
  const emdash = s.split(/\s+—\s+/);
  if (emdash.length >= 2) return { zh: emdash[0].trim(), en: emdash.slice(1).join(" — ").trim() };
  return { zh: s, en: null };
}

// Split body into paragraphs. Blank lines separate paragraphs;
// `---` chapter-end markers (which shouldn't appear in a chapter body
// after splitChapters) are also treated as paragraph breaks.
function splitParagraphs(body) {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.replace(/^---\s*$/gm, "").trim())
    .filter((p) => p.length > 0);
}

function slugId(book, hsk, chapterIdx) {
  return `${book}-hsk${hsk}-ch${String(chapterIdx).padStart(2, "0")}`;
}

function processMarkdownFile({
  filePath,
  bookId,
  bookMeta,
  hskLevel,
  sectionById,
  hskById,
}) {
  const markdown = readFileSync(filePath, "utf8");
  const chapters = splitChapters(markdown);
  const stories = [];
  for (let i = 0; i < chapters.length; i++) {
    const { title, body } = chapters[i];
    const { zh, en } = parseTitle(title);
    const paragraphs = splitParagraphs(body);
    const paraTokens = paragraphs.map((p) => tokenizeChinese(p));
    const allTokens = paraTokens.flat();
    const words = allTokens.filter((t) => t.kind === "word");
    const outOfLevel = words.filter((t) => {
      if (!t.vocab_id) return true; // not in HSK 1-3 vocab
      const lvl = hskById.get(t.vocab_id);
      return (lvl ?? 99) > hskLevel;
    }).length;
    const coverage = summarizeCoverage(allTokens);
    const section = inferSection(allTokens, sectionById);
    const id = slugId(bookId, hskLevel, i + 1);
    // Tokenize the Chinese title so the reader can expose per-word
    // tap-to-define on the h1. Reuses the prose tokenizer so vocab +
    // CEDICT resolution behaves identically.
    const title_tokens = tokenizeChinese(zh);
    // vocab_freq: how many times each in-HSK vocab id appears.
    // Powers runtime known-% coverage without loading the full story.
    const vocab_freq = {};
    for (const t of allTokens) {
      if (t.kind !== "word") continue;
      if (!t.vocab_id) continue;
      vocab_freq[t.vocab_id] = (vocab_freq[t.vocab_id] ?? 0) + 1;
    }
    const coverage_denom = {
      totalTokens: coverage.totalTokens,
      resolvedCedict: coverage.resolvedCedict,
    };
    stories.push({
      id,
      title_zh: zh,
      title_tokens,
      title_en: en,
      book_id: bookId,
      book_title_zh: bookMeta.title_zh,
      book_title_en: bookMeta.title_en,
      hsk_level: hskLevel,
      section,
      source: "graded-readers",
      source_ref: `${bookId}/hsk${hskLevel}/ch${i + 1}`,
      word_count: words.length,
      out_of_level_pct:
        words.length > 0 ? Number((outOfLevel / words.length).toFixed(4)) : 0,
      vocab_freq,
      coverage_denom,
      coverage,
      paragraphs: paraTokens.map((tokens) => ({ tokens })),
    });
  }
  return stories;
}

function run() {
  const opts = parseArgs(process.argv.slice(2));
  const root = join(opts.cacheDir, "output", "chinese");
  if (!existsSync(root)) {
    console.error(
      `graded-readers not found at ${root}. Clone to ${opts.cacheDir} first.`,
    );
    process.exit(1);
  }

  const { sectionById, hskById } = buildVocabSectionMap();
  const bookDirs = readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("_"))
    .map((d) => d.name)
    .sort();

  if (opts.clean && !opts.dryRun) {
    rmSync(STORIES_DIR, { recursive: true, force: true });
  }
  if (!opts.dryRun) {
    mkdirSync(STORIES_DIR, { recursive: true });
  }

  const index = [];
  let total = 0;
  outer: for (const bookId of bookDirs) {
    const metaPath = join(root, bookId, "metadata.json");
    if (!existsSync(metaPath)) continue;
    const bookMeta = JSON.parse(readFileSync(metaPath, "utf8"));
    for (const hskLevel of [1, 2, 3]) {
      if (!opts.onlyHsk.has(hskLevel)) continue;
      const mdPath = join(root, bookId, `hsk${hskLevel}_${bookId}.md`);
      if (!existsSync(mdPath)) continue;
      const stories = processMarkdownFile({
        filePath: mdPath,
        bookId,
        bookMeta,
        hskLevel,
        sectionById,
        hskById,
      });
      for (const s of stories) {
        if (total >= opts.limit) break outer;
        if (!opts.dryRun) {
          const outPath = join(STORIES_DIR, `${s.id}.json`);
          writeFileSync(outPath, JSON.stringify(s) + "\n");
        }
        const { paragraphs: _p, coverage: _c, ...indexEntry } = s;
        index.push(indexEntry);
        total++;
      }
    }
  }

  // Sort index deterministically: by hsk_level, then by id.
  index.sort((a, b) => {
    if (a.hsk_level !== b.hsk_level) return a.hsk_level - b.hsk_level;
    return a.id.localeCompare(b.id);
  });

  if (!opts.dryRun) {
    writeFileSync(INDEX_PATH, JSON.stringify(index, null, 2) + "\n");
  }

  // Summary
  const bySection = new Map();
  const byLevel = { 1: 0, 2: 0, 3: 0 };
  let sumOol = 0;
  for (const s of index) {
    byLevel[s.hsk_level]++;
    bySection.set(s.section, (bySection.get(s.section) ?? 0) + 1);
    sumOol += s.out_of_level_pct;
  }
  const avgOol = index.length > 0 ? sumOol / index.length : 0;
  console.log(
    `${opts.dryRun ? "[dry-run] " : ""}Imported ${index.length} stories ` +
      `(HSK1 ${byLevel[1]}, HSK2 ${byLevel[2]}, HSK3 ${byLevel[3]})`,
  );
  console.log(`Average out-of-level ratio: ${(avgOol * 100).toFixed(1)}%`);
  console.log("Sections:");
  for (const [s, n] of [...bySection.entries()].sort((a, b) => b[1] - a[1])) {
    console.log(`  ${s.padEnd(20)} ${n}`);
  }
}

run();
