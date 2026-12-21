// Shared loader for the no7z/hsk-sentences-audio sibling checkout
// (../hsk-sentences-audio). Data is CC-BY-SA 4.0.

import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const NO7Z_ROOT = path.resolve(
  __dirname,
  "..",
  "..",
  "..",
  "hsk-sentences-audio",
);

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(NO7Z_ROOT, rel), "utf8"));
}

export function loadNo7zSentences() {
  return readJson("dist/sentences.json");
}

// { points: [...], i18n: { categories, subcategories, ... } }
export function loadNo7zGrammar() {
  return {
    points: readJson("data/grammar_points.json"),
    i18n: readJson("data/grammar_i18n_en.json"),
  };
}

// Exact tag if HEAD is tagged, else the commit sha. Used to pin audio URLs.
export function no7zRef() {
  const run = (cmd) =>
    execSync(cmd, { cwd: NO7Z_ROOT, stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  try {
    return run("git describe --tags --exact-match");
  } catch {
    return run("git rev-parse HEAD");
  }
}
