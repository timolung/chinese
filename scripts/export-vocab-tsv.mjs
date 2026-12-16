#!/usr/bin/env node
// Dump vocab ids in the `enrichment` sheet shape so they can be pasted
// into the sheet. Writes vocab-export.tsv at the repo root (gitignored).
//
// Columns: id, breakdown_json, updated_at
// For every id in data/vocab.json:
//   - If an existing enrichment row is known (fetched from the sheet),
//     its breakdown_json + updated_at are carried through verbatim.
//   - Otherwise a stub breakdown_json is emitted — valid Breakdown
//     schema (kind:"uncertain", empty components, hook:"N/A",
//     note:"N/A") so the review card doesn't duplicate the pinyin +
//     english already rendered from vocab.json.
//     The stub's updated_at is the Unix epoch so any real enrichment
//     generated later always wins the newest-wins sync.
//
// Sheet fetch is best-effort: if VITE_SHEETS_URL is missing from
// .env.local or unreachable, the script still runs — every row just
// gets a stub.
//
// Flags:
//   --levels=4,5,6,7   restrict to hsk_level values (default: all)
//   --out=path.tsv     override output path
//   --no-fetch         skip the sheet GET, every row gets a stub
//   --blank            emit empty cells for new rows instead of stubs
//
// No Claude API calls, no writes to the sheet. Local + free.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const VOCAB = path.resolve(ROOT, "data", "vocab.json");
const DEFAULT_OUT = path.resolve(ROOT, "vocab-export.tsv");

let outPath = DEFAULT_OUT;
let levels = null;
let fetchSheet = true;
let blank = false;
for (const a of process.argv.slice(2)) {
  if (a === "--no-fetch") fetchSheet = false;
  else if (a === "--blank") blank = true;
  else if (a.startsWith("--out=")) outPath = path.resolve(a.slice("--out=".length));
  else if (a.startsWith("--levels=")) {
    levels = new Set(
      a
        .slice("--levels=".length)
        .split(",")
        .map((s) => Number(s.trim()))
        .filter(Number.isFinite),
    );
  }
}

// Stubs use the epoch so any real enrichment wins newest-wins sync.
const STUB_UPDATED_AT = "1970-01-01T00:00:00.000Z";

// All N/A — pinyin/english are already shown from vocab.json on the
// review card, so repeating them here would double-print.
const STUB_BREAKDOWN_JSON = JSON.stringify({
  kind: "uncertain",
  components: [],
  hook: "N/A",
  note: "N/A",
});

// Load .env.local without a dep — mirrors scripts/enrich-batch.mjs.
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

async function fetchExisting() {
  const url = process.env.VITE_SHEETS_URL;
  if (!url) {
    console.log(
      "VITE_SHEETS_URL not set — skipping sheet fetch.",
    );
    return new Map();
  }
  try {
    const resp = await fetch(`${url}?action=enrichment`);
    const body = await resp.json();
    if (!body?.ok) throw new Error(body?.error ?? "GET enrichment failed");
    const map = new Map();
    for (const [id, row] of Object.entries(body.data)) {
      map.set(id, row);
    }
    console.log(`Fetched ${map.size} existing enrichment rows from sheet.`);
    return map;
  } catch (err) {
    console.warn(
      `Sheet fetch failed (${err.message}). Continuing without existing rows.`,
    );
    return new Map();
  }
}

function clean(v) {
  return String(v ?? "").replace(/[\t\r\n]+/g, " ");
}

const vocab = JSON.parse(fs.readFileSync(VOCAB, "utf8"));
const rows = levels ? vocab.filter((v) => levels.has(v.hsk_level)) : vocab;
const existing = fetchSheet ? await fetchExisting() : new Map();

const header = ["id", "breakdown_json", "updated_at"].join("\t");
const lines = [header];
let preserved = 0;
let stubbed = 0;
let blanked = 0;
for (const v of rows) {
  const row = existing.get(v.id);
  let breakdown = "";
  let updated = "";
  if (row && row.breakdown_json) {
    // The sheet stores breakdown_json as a JSON string. Pass it through
    // untouched so round-trip paste doesn't re-serialize it.
    breakdown = typeof row.breakdown_json === "string"
      ? row.breakdown_json
      : JSON.stringify(row.breakdown_json);
    updated = row.updated_at ?? "";
    preserved++;
  } else if (blank) {
    blanked++;
  } else {
    breakdown = STUB_BREAKDOWN_JSON;
    updated = STUB_UPDATED_AT;
    stubbed++;
  }
  lines.push([clean(v.id), clean(breakdown), clean(updated)].join("\t"));
}

fs.writeFileSync(outPath, lines.join("\n") + "\n");
const summary = [
  `${preserved} existing (preserved)`,
  blank ? `${blanked} blank` : `${stubbed} stub`,
].join(", ");
console.log(
  `Wrote ${rows.length} rows (${summary}) to ${path.relative(process.cwd(), outPath)}`,
);
