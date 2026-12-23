#!/usr/bin/env node
// Import Lu Xun's 呐喊 (1923, public domain) from Chinese Wikisource
// into data/stories/nahan-hsk7-ch<K>.json, tagged HSK 7 ("7+").
// Original, unabridged text: not graded like the graded-readers books.
//
// Pages are cached in ~/.cache/wikisource-luxun/, so only the first
// run touches the network. Wikisource rate-limits quick bursts, hence
// the long pause between fetches.
//
// Run `npm run rebuild-stories-index` afterwards (dev/build do it too).
// Flags: --dry-run

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { buildVocabSectionMap, inferSection } from "./lib/story-section.mjs";
import { tokenizeChinese } from "./lib/tokenize-chinese.mjs";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const STORIES_DIR = join(REPO_ROOT, "data", "stories");
const CACHE_DIR = join(homedir(), ".cache", "wikisource-luxun");
const FETCH_PAUSE_MS = 25_000;

// Collection order. `split` turns each h2 chapter into its own story.
const PAGES = [
  { page: "狂人日記", zh: "狂人日记", en: "A Madman's Diary" },
  { page: "孔乙己", zh: "孔乙己", en: "Kong Yiji" },
  { page: "藥", zh: "药", en: "Medicine" },
  { page: "明天", zh: "明天", en: "Tomorrow" },
  { page: "一件小事", zh: "一件小事", en: "A Small Incident" },
  { page: "頭髮的故事", zh: "头发的故事", en: "The Story of Hair" },
  { page: "風波", zh: "风波", en: "Storm in a Teacup" },
  { page: "故鄉", zh: "故乡", en: "My Old Home" },
  { page: "阿Ｑ正傳", zh: "阿Q正传", en: "The True Story of Ah Q", split: true },
  { page: "端午節", zh: "端午节", en: "The Dragon Boat Festival" },
  { page: "白光", zh: "白光", en: "The White Light" },
  { page: "兔和貓", zh: "兔和猫", en: "The Rabbits and the Cat" },
  { page: "鴨的喜劇", zh: "鸭的喜剧", en: "A Comedy of Ducks" },
  { page: "社戲", zh: "社戏", en: "Village Opera" },
];

// Wikisource serves simplified text (variant=zh-hans) but keeps some
// old variant characters. Modernize them so dictionary lookup works.
const VARIANTS = {
  馀: "余", 儍: "傻", 偸: "偷", 餧: "喂", 賸: "剩", 䜿: "竖", "𬬻": "炉",
  沈: "沉", 豫: "预", 甚么: "什么", Ｑ: "Q", Ｎ: "N", "\u3000": " ",
};
const VARIANT_RE = new RegExp(Object.keys(VARIANTS).join("|"), "gu");

async function fetchPage(page) {
  const path = join(CACHE_DIR, `${page}.json`);
  if (!existsSync(path)) {
    const url = new URL("https://zh.wikisource.org/w/api.php");
    url.search = new URLSearchParams({
      action: "parse",
      format: "json",
      formatversion: "2",
      prop: "text|revid",
      redirects: "1",
      variant: "zh-hans",
      page,
    });
    await sleep(FETCH_PAUSE_MS);
    const res = await fetch(url, {
      headers: { "User-Agent": "story-importer/1.0" },
    });
    if (!res.ok) throw new Error(`${page}: HTTP ${res.status}`);
    const data = await res.json();
    if (!data.parse) throw new Error(`${page}: ${data.error?.info}`);
    writeFileSync(path, JSON.stringify(data));
  }
  return JSON.parse(readFileSync(path, "utf8")).parse.text;
}

// Editions mix 「」, 『』, ‘’ and “”. Normalize to “” with ‘’ nested.
function normalizeQuotes(text) {
  let depth = 0;
  return text.replace(/[「『‘“」』’”]/g, (q) => {
    if ("「『‘“".includes(q)) return depth++ % 2 === 0 ? "“" : "‘";
    if (depth > 0) depth--;
    return depth % 2 === 0 ? "”" : "’";
  });
}

function cleanText(html) {
  const text = html
    .replace(/<span class="mw-editsection">.*$/s, "")
    .replace(/<span class="variant-tooltip".*?<\/span>/gs, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[​\n]/g, "")
    .replace(VARIANT_RE, (v) => VARIANTS[v])
    .trim();
  return normalizeQuotes(text);
}

// → [{ heading: string | null, paragraphs: string[] }]
function parseChapters(html) {
  const start = html.indexOf("prp-pages-output");
  const end = html.indexOf("licenseContainer", start);
  if (start < 0 || end < 0) throw new Error("unexpected page layout");
  const chapters = [{ heading: null, paragraphs: [] }];
  const blocks = html
    .slice(start, end)
    .replace(/<style.*?<\/style>/gs, "")
    .matchAll(/<(p|h2|dd)\b[^>]*>(.*?)<\/\1>/gs);
  for (const [, tag, inner] of blocks) {
    const text = cleanText(inner);
    // "（留）" is a stray typesetting mark after 鸭的喜剧.
    if (!text || text === "（留）") continue;
    if (tag === "h2") chapters.push({ heading: text, paragraphs: [] });
    else chapters.at(-1).paragraphs.push(text);
  }
  return chapters.filter((c) => c.paragraphs.length > 0);
}

function toStories({ page, zh, en, split }, html) {
  const chapters = parseChapters(html);
  if (split) {
    return chapters.map((c, i) => ({
      title_zh: `${zh}：${c.heading}`,
      title_en: `${en}, Chapter ${i + 1}`,
      source_ref: `zh.wikisource.org/${page}#${i + 1}`,
      paragraphs_raw: c.paragraphs,
    }));
  }
  return [
    {
      title_zh: zh,
      title_en: en,
      source_ref: `zh.wikisource.org/${page}`,
      paragraphs_raw: chapters.flatMap((c) =>
        c.heading ? [c.heading, ...c.paragraphs] : c.paragraphs,
      ),
    },
  ];
}

const dryRun = process.argv.includes("--dry-run");
mkdirSync(CACHE_DIR, { recursive: true });
const { sectionById } = buildVocabSectionMap();

const stories = [];
for (const entry of PAGES) {
  stories.push(...toStories(entry, await fetchPage(entry.page)));
}

stories.forEach((s, i) => {
  const tokens = tokenizeChinese(s.paragraphs_raw.join("\n"));
  const words = tokens.filter((t) => t.kind === "word");
  const outOfLevel = words.filter((t) => !t.vocab_id).length;
  const id = `nahan-hsk7-ch${String(i + 1).padStart(2, "0")}`;
  const story = {
    id,
    title_zh: s.title_zh,
    title_raw: s.title_zh,
    title_en: s.title_en,
    book_id: "nahan",
    book_title_zh: "呐喊",
    book_title_en: "Call to Arms (Lu Xun)",
    hsk_level: 7,
    section: inferSection(tokens, sectionById),
    source: "wikisource",
    source_ref: s.source_ref,
    word_count: words.length,
    out_of_level_pct: Number((outOfLevel / words.length).toFixed(4)),
    paragraphs_raw: s.paragraphs_raw,
  };
  if (!dryRun) {
    writeFileSync(join(STORIES_DIR, `${id}.json`), JSON.stringify(story) + "\n");
  }
  const chars = s.paragraphs_raw.join("").length;
  console.log(`${id}  ${s.title_zh}  ${s.paragraphs_raw.length} paras, ${chars} chars`);
});
console.log(`${dryRun ? "[dry-run] " : ""}${stories.length} stories`);
