// Read/write data/enrichment.json: { [vocabId]: Breakdown }.
// One entry per line, ids sorted, so git diffs stay readable.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const ENRICHMENT_PATH = path.resolve(ROOT, "data", "enrichment.json");

export function readEnrichment() {
  if (!fs.existsSync(ENRICHMENT_PATH)) return {};
  return JSON.parse(fs.readFileSync(ENRICHMENT_PATH, "utf8"));
}

// Drop "N/A" / empty hook and note so the UI just hides them.
export function normalizeBreakdown(bd) {
  const out = { ...bd };
  for (const k of ["hook", "note"]) {
    const v = typeof out[k] === "string" ? out[k].trim() : "";
    if (!v || v === "N/A") delete out[k];
  }
  return out;
}

export function writeEnrichment(map) {
  const ids = Object.keys(map).sort();
  const lines = ids.map(
    (id) => `${JSON.stringify(id)}:${JSON.stringify(normalizeBreakdown(map[id]))}`,
  );
  fs.writeFileSync(ENRICHMENT_PATH, "{\n" + lines.join(",\n") + "\n}\n");
  return ids.length;
}
