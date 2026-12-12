#!/usr/bin/env node
// Generate component breakdowns for one batch of vocab entries and
// POST them to the Apps Script `enrichment` sheet.
//
// Env:
//   ANTHROPIC_API_KEY      required
//   SITE_WRITE_PASSWORD    required (the raw password, hashed server-side)
//   VITE_SHEETS_URL        required (read from .env.local if present)
//
// Usage:
//   node scripts/enrich-batch.mjs             # next 150 unenriched
//   node scripts/enrich-batch.mjs --size 300  # bigger batch
//   node scripts/enrich-batch.mjs --dry-run   # print prompt, don't call

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VOCAB = path.resolve(ROOT, "data", "vocab.json");

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");
const force = args.has("--force");
const sizeArg = process.argv.find((a) => a.startsWith("--size="));
const BATCH_SIZE = Number(sizeArg?.split("=")[1] ?? 150);
const WORDS_PER_CALL = 10;

// Load .env.local manually (no dep).
function loadEnv() {
  const p = path.resolve(ROOT, ".env.local");
  if (!fs.existsSync(p)) return;
  const text = fs.readFileSync(p, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    if (!(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}
loadEnv();

function require_(name) {
  if (!process.env[name]) {
    console.error(`${name} not set`);
    process.exit(1);
  }
  return process.env[name];
}

const SHEETS_URL = require_("VITE_SHEETS_URL");
const WRITE_PASSWORD = require_("SITE_WRITE_PASSWORD");
const client = new Anthropic({ apiKey: require_("ANTHROPIC_API_KEY") });

const vocab = JSON.parse(fs.readFileSync(VOCAB, "utf8"));

async function fetchExistingIds() {
  const resp = await fetch(`${SHEETS_URL}?action=enrichment`);
  const body = await resp.json();
  if (!body?.ok) throw new Error(body?.error ?? "GET enrichment failed");
  return new Set(Object.keys(body.data));
}

async function writeRows(rows) {
  const resp = await fetch(SHEETS_URL, {
    method: "POST",
    body: JSON.stringify({
      action: "enrichment",
      password: WRITE_PASSWORD,
      data: rows,
    }),
  });
  const body = await resp.json();
  if (!body?.ok) throw new Error(body?.error ?? "POST enrichment failed");
  return body.data;
}

const SYSTEM = `You write component breakdowns for Chinese HSK vocabulary.
Output is a JSON array; each element corresponds to one input word in
order.

Shape (one element):
{
  "id": "<same id>",
  "breakdown": {
    "kind": "picto" | "compound-meaning" | "compound-sound" | "uncertain",
    "components": [
      { "role": "meaning", "glyph": "<glyph>", "gloss": "<short english>" }
      | { "role": "sound",  "glyph": "<glyph>", "pinyin": "<pinyin>",
          "match": "exact" | "approx" | "lost" }
    ],
    "hook": "<one-line memory mnemonic, <= 140 chars>",
    "note": "<optional clarification, or omit>"
  }
}

HARD RULES — follow strictly:

1. **Every "glyph" in "components" must be visually recognizable inside
   the simplified character.** Open the character in your head and
   confirm the part is literally present. If it isn't, don't list it.
   This is the single most common failure mode.

2. **"uncertain" is strongly preferred over a plausible-sounding
   invention.** When etymology is debated, obscured by simplification,
   or you're reaching, use kind "uncertain" with no components and a
   short note explaining why.

3. **For multi-character words (两个以上汉字):** each character is a
   single "meaning" component. Do NOT decompose further. Example:
   爱好 → components [爱=love, 好=good].

4. **For single-character 形声字 (meaning + sound):** exactly one
   meaning component and one sound component. The sound component's
   "match" is "exact" if the phonetic's pinyin equals the character's
   modern pinyin, "approx" if same final or minor vowel difference,
   "lost" if historically phonetic but not anymore.

5. **For pictographs or 会意字 (meaning-meaning compounds):** use kind
   "picto" (single-element origin) or "compound-meaning" (two+
   meanings combined). No sound component.

6. **Hook rules:** concrete, ≤140 chars, no filler like "this word
   means" or "remember that". Use imagery that references the
   components you listed.

7. **Never invent a phonetic that isn't present.** Example: 班 does NOT
   contain 巾 or 般; it decomposes to 王 + 刂 + 王. If you'd have to
   guess, pick "uncertain".

Output a raw JSON array, no prose, no markdown fences.`;

async function callOnce(batch, attempt = 0) {
  const userMsg = `Generate breakdowns for these ${batch.length} words:

${batch
  .map(
    (v) =>
      `${v.id}  |  ${v.simplified}  (${v.pinyin})  —  ${v.english.join("; ")}  [HSK ${v.hsk_level}]`,
  )
  .join("\n")}

Return the JSON array only.`;
  if (dryRun) {
    console.log("--- SYSTEM ---\n" + SYSTEM.slice(0, 1000) + "...\n");
    console.log("--- USER ---\n" + userMsg);
    return [];
  }
  const resp = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4096,
    system: SYSTEM,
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
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    if (attempt < 1) {
      console.error(`  parse fail; retrying once`);
      return callOnce(batch, attempt + 1);
    }
    console.error("parse failure. raw:\n", text.slice(0, 1000));
    throw e;
  }
}

function chunks(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

async function main() {
  console.log("fetching current enrichment sheet …");
  const existing = dryRun ? new Set() : await fetchExistingIds();
  console.log(`  ${existing.size} entries already have a breakdown`);

  const todo = (force ? vocab : vocab.filter((v) => !existing.has(v.id))).slice(
    0,
    BATCH_SIZE,
  );
  if (force) console.log("  --force: re-generating even for existing rows");
  if (todo.length === 0) {
    console.log("nothing to do — all entries enriched");
    return;
  }
  console.log(
    `batch: ${todo.length} entries (${todo[0].id} → ${todo.at(-1).id})`,
  );

  const callBatches = chunks(todo, WORDS_PER_CALL);
  let writtenTotal = 0;
  for (let i = 0; i < callBatches.length; i++) {
    const cb = callBatches[i];
    const started = Date.now();
    const results = await callOnce(cb);
    if (dryRun) {
      console.log(`[dry-run] would have called for ${cb.length} words`);
      break;
    }
    const rows = results
      .filter((r) => r?.id && r?.breakdown)
      .map((r) => ({
        id: r.id,
        breakdown_json: JSON.stringify(r.breakdown),
      }));
    if (rows.length === 0) {
      console.log(`  call ${i + 1}/${callBatches.length}  no valid rows`);
      continue;
    }
    await writeRows(rows);
    writtenTotal += rows.length;
    const elapsed = ((Date.now() - started) / 1000).toFixed(1);
    console.log(
      `  call ${i + 1}/${callBatches.length}  wrote=${rows.length}/${cb.length}  ${elapsed}s`,
    );
  }
  console.log(`done. wrote ${writtenTotal} rows this batch.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
