#!/usr/bin/env node
// Puts reviewed meanings in the app: data/word-meanings.json, and from it the English of those
// words in data/vocab.json, whose first entry is what lists, hints and games show.
//   node scripts/import-word-meanings.mjs FILE ...
// A FILE is NN.out.txt with NN.key.json beside it. A line of it is a word:
//   number | label | meaning; same meaning @HSK = sentence letters | next meaning ... | x = letters
// up to a line SENTENCES. Everything a word had before is replaced. Local, free. Then run
// build-sentence-literal.mjs.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { plain, problems } from "./lib/word-meanings.mjs";

const DATA = join(dirname(dirname(fileURLToPath(import.meta.url))), "data");
const OUT = join(DATA, "word-meanings.json");
const LABELS = join(DATA, "word-labels.json");
const SENTENCES = ["sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted", "sentences-first", "sentences-more"];
const read = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {});
const meanings = read(OUT);
const labels = read(LABELS);
const pos = read(join(DATA, "word-pos.json")); // where the official list says otherwise, by hand

for (const file of process.argv.slice(2)) {
  const key = JSON.parse(readFileSync(file.replace(".out.txt", ".key.json"), "utf8"));
  for (const line of readFileSync(file, "utf8").split("SENTENCES")[0].split("\n")) {
    if (!/^\d+ \|/.test(line)) continue;
    const [n, label, ...rest] = line.split("|").map((x) => x.trim());
    const { w, s } = key[n];
    labels[w] = label;
    meanings[w] = rest.filter((m) => !/^x\s*=/.test(m)).map((m) => {
      const [, en, hsk, letters] = m.match(/^(.*?)\s*@(\d)(?:-9)?\s*(?:=\s*([a-h, ]*))?$/);
      const glosses = en.split(/;\s*/); // "to work; work" is one
      return { en: glosses.filter((g, i) => !glosses.slice(0, i).some((x) => plain(x) === plain(g))), hsk: Number(hsk), s: [...(letters ?? "").replace(/[^a-h]/g, "")].map((l) => s["abcdefgh".indexOf(l)]) };
    });
  }
}

// Examples picked by hand for meanings that had none: { word: { first gloss: [ids] } }
for (const [w, picked] of Object.entries(read(join(DATA, "word-meaning-examples.json"))))
  for (const [gloss, ids] of Object.entries(picked)) {
    const m = meanings[w]?.find((x) => x.en[0] === gloss);
    if (!m) throw new Error(`word-meaning-examples.json: ${w} has no meaning "${gloss}"`);
    m.s = [...new Set([...m.s, ...ids])];
  }

// Sentences corrected since (fix-sentences.mjs) may have a new id, or no longer have the word.
const words = new Map(SENTENCES.flatMap((f) => read(join(DATA, `${f}.json`)).sentences).map((s) => [s.id, s.tok]));
for (const [w, m] of Object.entries(meanings))
  for (const x of m) x.s = x.s.map((id) => (words.has(id) ? id : `ada-${id}`)).filter((id) => words.get(id)?.join(" ").includes(w));

const wrong = Object.entries(meanings).flatMap(([w, m]) => problems(w, labels[w], m));
if (wrong.length) throw new Error(`\n${wrong.join("\n")}`);

const lines = (o) => `{\n${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n")}\n}\n`;
writeFileSync(OUT, lines(meanings));
writeFileSync(LABELS, lines(labels));

const vocabFile = join(DATA, "vocab.json");
const vocab = JSON.parse(readFileSync(vocabFile, "utf8"));
for (const v of vocab) {
  v.pos = pos[v.simplified] ?? v.pos;
  const m = meanings[v.simplified];
  if (!m) continue;
  // The label, then what it doesn't say yet.
  const label = labels[v.simplified];
  const said = new Set([label, ...label.split(/,\s*/)].map(plain));
  v.english = [label, ...m.flatMap((x) => x.en).filter((g) => !said.has(plain(g)))];
}
writeFileSync(vocabFile, `${JSON.stringify(vocab, null, 2)}\n`);
console.log(Object.keys(meanings).length, "words,", Object.values(meanings).filter((m) => m.length > 1).length, "with more than one meaning");
