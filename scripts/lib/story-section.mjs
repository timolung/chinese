// Infer a story's vocab section from its tokens. Shared by
// import-stories.mjs and import-wikisource.mjs.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const VOCAB_JSON = join(REPO_ROOT, "data", "vocab.json");

export function buildVocabSectionMap() {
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

export function inferSection(tokens, sectionById) {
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
