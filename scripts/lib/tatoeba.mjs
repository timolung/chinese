// Tatoeba's exports, for the scripts that import sentences from it. The downloads
// are kept in ~/.cache/tatoeba; delete it to get newer ones.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CACHE = join(homedir(), ".cache", "tatoeba");
const EXPORTS = "https://downloads.tatoeba.org/exports/per_language";

export async function rows(lang, name) {
  const path = join(CACHE, name);
  if (!existsSync(path)) {
    console.log(`Downloading ${name} ...`);
    const res = await fetch(`${EXPORTS}/${lang}/${name}`);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  return execFileSync("bzcat", [path], { maxBuffer: 2 ** 30 })
    .toString()
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("\t"));
}
