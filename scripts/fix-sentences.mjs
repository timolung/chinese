#!/usr/bin/env node
// Corrects sentences in the sentence files, and where data/sentences.json has them on a card.
//   node scripts/fix-sentences.mjs
// data/sentence-edits.json lists them by hand: { id: { zh?, en?, py? } }, the Chinese with a space
// between words. A recorded sentence with other Chinese gets the id ada-<id>: its recording no
// longer fits. Can be run again. Run it after any script that writes one of FILES, then run
// build-sentence-literal.mjs.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { sentencePinyin } from "./lib/sentence-pinyin.mjs";
import { vocab } from "./lib/vocab-words.mjs";

const DATA = join(dirname(dirname(fileURLToPath(import.meta.url))), "data");
const FILES = ["sentence-corpus", "sentences-tatoeba", "sentences-wiktionary", "sentences-adapted", "sentences-first", "sentences-more"];
const edits = JSON.parse(readFileSync(join(DATA, "sentence-edits.json"), "utf8"));
const levels = new Map(vocab.map((v) => [v.simplified, v.hsk_level]));
const toPinyin = sentencePinyin();
const todo = new Set(Object.keys(edits));
const cards = JSON.parse(readFileSync(join(DATA, "sentences.json"), "utf8"));

for (const name of FILES) {
  const path = join(DATA, `${name}.json`);
  let text = readFileSync(path, "utf8");
  for (const s of JSON.parse(text).sentences) {
    const from = s.id.replace(/^ada-(?=hsk)/, "");
    const edit = edits[from];
    if (!edit) continue;
    todo.delete(from);
    const now = { ...s, en: edit.en ?? s.en };
    if (edit.zh) {
      const zh = edit.zh.replace(/ /g, "");
      const tok = edit.zh.split(" ").map((t) => t.replace(/[^\p{Script=Han}\p{L}\d]/gu, "")).filter(Boolean);
      if (zh !== s.zh || (edit.py && edit.py !== s.py))
        Object.assign(now, { id: name === "sentence-corpus" && s.id === from ? `ada-${from}` : s.id, zh, tok, py: edit.py ?? toPinyin(zh, tok), lvl: Math.max(...tok.map((t) => levels.get(t) ?? 0)) });
    }
    // In the text, so the rest of the file stays as it is.
    const old = JSON.stringify(s);
    if (!text.includes(old)) throw new Error(`${s.id}: not found as written`);
    text = text.replace(old, () => JSON.stringify(now));
    for (const c of Object.values(cards))
      if (c.sentence_id === s.id)
        Object.assign(c, { sentence_id: now.id, zh: now.zh, pinyin: now.py, en: now.en, audio: now.id === s.id ? c.audio : null });
  }
  writeFileSync(path, text);
}
writeFileSync(join(DATA, "sentences.json"), `${JSON.stringify(cards, null, 2)}\n`);
if (todo.size) throw new Error(`no longer in the app: ${[...todo].join(" ")}`);
