// Word → vocab id. A word repeated at several HSK levels gets the id of its
// lowest, like src/data/duplicateWords.ts.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

let ids = null;

export function vocabIdsByText() {
  if (ids) return ids;
  const vocab = JSON.parse(readFileSync(join(REPO_ROOT, "data", "vocab.json"), "utf8"));
  const lowest = new Map();
  for (const v of vocab) {
    const seen = lowest.get(v.simplified);
    if (!seen || v.hsk_level < seen.hsk_level) lowest.set(v.simplified, v);
  }
  ids = new Map([...lowest].map(([word, v]) => [word, v.id]));
  return ids;
}
