#!/usr/bin/env node
// Tag each vocab entry with a single `section` from data/sections.json.
// Uses Claude Haiku. Reads ANTHROPIC_API_KEY from env.
// Resumable: writes to data/vocab.json in place after each batch.
//
// Usage:
//   ANTHROPIC_API_KEY=sk-... node scripts/tag-sections.mjs
//
// Options:
//   --batch-size N      (default 200)
//   --force             re-tag entries that already have a section
//   --dry-run           print one batch's prompt and exit

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VOCAB = path.resolve(__dirname, "..", "data", "vocab.json");
const SECTIONS = path.resolve(__dirname, "..", "data", "sections.json");

const args = new Set(process.argv.slice(2));
const batchSize = Number(
  process.argv.find((a) => a.startsWith("--batch-size="))?.split("=")[1] ?? 200,
);
const force = args.has("--force");
const dryRun = args.has("--dry-run");

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY not set");
  process.exit(1);
}

const vocab = JSON.parse(fs.readFileSync(VOCAB, "utf8"));
const { sections } = JSON.parse(fs.readFileSync(SECTIONS, "utf8"));
const sectionSet = new Set(sections);

const todo = vocab.filter((v) => force || !v.section);
console.log(
  `${vocab.length} total; ${todo.length} to tag (${vocab.length - todo.length} already tagged)`,
);
if (todo.length === 0) process.exit(0);

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const system = `You classify Chinese HSK vocabulary with a single theme tag.
Pick exactly one tag per word from this fixed vocabulary:

${sections.join(", ")}

Rules:
- Pick the most specific semantic tag that fits.
- "function-words": particles, aspectual markers, auxiliary verbs, discourse markers (的, 了, 吗, 把, 被, 就, 也).
- "classifiers": measure words only (个, 本, 只, 件).
- "greetings": salutations and polite formulas (你好, 再见, 谢谢).
- "pronouns": personal, demonstrative, interrogative pronouns (我, 你, 这, 谁).
- "numbers": digits, ordinals, counting units (一, 二, 第, 百).
- "actions-common": general-purpose verbs (做, 用, 给).
- "actions-motion": movement and travel verbs (去, 来, 走, 跑).
- "actions-mental": cognition and feeling verbs (想, 觉得, 希望).
- When a word is clearly about a noun category (food, home, body, etc.), choose that noun category over a generic action tag.
- When in doubt between two tags, prefer the one that describes meaning over the one that describes grammatical role.
- NEVER invent a tag that is not in the list above.

Output a raw JSON array of objects with exactly \`id\` and \`section\` fields and nothing else.
No markdown fences, no prose.`;

function formatWord(v) {
  return `${v.id}: ${v.simplified} (${v.pinyin}) — ${v.english.join("; ")}`;
}

async function tagBatch(batch) {
  const userMsg = `Tag these ${batch.length} entries:

${batch.map(formatWord).join("\n")}

Return only JSON.`;

  if (dryRun) {
    console.log("--- SYSTEM ---\n" + system);
    console.log("--- USER ---\n" + userMsg.slice(0, 2000) + "\n...");
    process.exit(0);
  }

  const resp = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 8000,
    system,
    messages: [{ role: "user", content: userMsg }],
  });
  const text = resp.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    console.error("Parse error. Raw response:\n", text);
    throw e;
  }
  return parsed;
}

const idToEntry = new Map(vocab.map((v) => [v.id, v]));

function chunks(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

let appliedTotal = 0;
let batchNo = 0;
const batches = chunks(todo, batchSize);
for (const batch of batches) {
  batchNo += 1;
  const started = Date.now();
  const result = await tagBatch(batch);
  let appliedBatch = 0;
  let rejected = 0;
  for (const row of result) {
    if (!row?.id || !row?.section) {
      rejected += 1;
      continue;
    }
    if (!sectionSet.has(row.section)) {
      rejected += 1;
      continue;
    }
    const entry = idToEntry.get(row.id);
    if (!entry) {
      rejected += 1;
      continue;
    }
    entry.section = row.section;
    appliedBatch += 1;
  }
  appliedTotal += appliedBatch;
  fs.writeFileSync(VOCAB, JSON.stringify(vocab, null, 2) + "\n");
  const elapsed = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    `batch ${batchNo}/${batches.length}  applied=${appliedBatch}/${batch.length}  rejected=${rejected}  ${elapsed}s`,
  );
}

const remaining = vocab.filter((v) => !v.section).length;
console.log(
  `done. applied=${appliedTotal} total. still missing section: ${remaining}`,
);
