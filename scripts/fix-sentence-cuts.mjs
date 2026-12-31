#!/usr/bin/env node
// Puts words back together that the sentence files have in pieces (报 到 → 报到), so
// lessons find a sentence for them.
//   node scripts/fix-sentence-cuts.mjs
// data/sentence-cuts.json lists them by hand: { sentence id: its words }. Run it after
// any script that writes one of FILES, then run build-sentence-literal.mjs.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DATA = join(dirname(dirname(fileURLToPath(import.meta.url))), "data");
const FILES = ["sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted"];

const cuts = new Map(
  Object.entries(JSON.parse(readFileSync(join(DATA, "sentence-cuts.json"), "utf8"))).map(([id, s]) => [id, s.split(" ")]),
);
for (const name of FILES) {
  const path = join(DATA, `${name}.json`);
  let text = readFileSync(path, "utf8");
  for (const s of JSON.parse(text).sentences) {
    const tok = cuts.get(s.id);
    if (!tok) continue;
    cuts.delete(s.id);
    if (tok.join("") !== s.tok.join("")) throw new Error(`${s.id}: the sentence is now ${s.zh}`);
    // In the text, so the rest of the file stays as it is.
    const old = JSON.stringify(s);
    if (!text.includes(old)) throw new Error(`${s.id}: not found as written`);
    text = text.replace(old, () => JSON.stringify({ ...s, tok }));
  }
  writeFileSync(path, text);
}
if (cuts.size) throw new Error(`no longer in the app: ${[...cuts.keys()].join(" ")}`);
