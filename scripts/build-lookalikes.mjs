#!/usr/bin/env node
// Characters that are easy to mistake for each other, for the look-alike
// drill. Local, free. Two sources:
//   1. data/lookalike-pairs.json — reviewed by hand: `groups` of simple
//      characters no rule finds (己已), and `exclude`d pairs that the rule
//      below gets wrong.
//   2. Make Me a Hanzi (see import-makemeahanzi.mjs): two characters whose
//      only difference is the radical (晴 情 清), i.e. they share the other
//      part in the same place. Side-by-side ones also match that part (青).
// Writes data/lookalikes.json: { [char]: "most alike first" }, HSK characters
// only.
//   node scripts/build-lookalikes.mjs

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const data = (f) => join(ROOT, "data", f);
const MMAH = process.env.MMAH_DIR ?? join(homedir(), ".cache", "makemeahanzi");

const MAX_PER_CHAR = 8;
const MAX_FAMILY = 12; // a part shared more widely than this tells you little
const MIN_STROKES = 3;
const COMMON_RADICAL = 25; // 口 木 日: everywhere, so sharing one means nothing

if (!existsSync(join(MMAH, "dictionary.txt"))) {
  console.error(`Make Me a Hanzi not found in ${MMAH}; see scripts/import-makemeahanzi.mjs`);
  process.exit(1);
}
const lines = (f) =>
  readFileSync(join(MMAH, f), "utf8").trim().split("\n").map((l) => JSON.parse(l));
const dict = new Map(lines("dictionary.txt").map((d) => [d.character, d]));
const strokes = new Map(lines("graphics.txt").map((g) => [g.character, g.strokes.length]));
const vocab = JSON.parse(readFileSync(data("vocab.json"), "utf8"));
const { groups, exclude } = JSON.parse(readFileSync(data("lookalike-pairs.json"), "utf8"));

const level = new Map(); // character → easiest HSK level it appears at
for (const v of vocab)
  for (const c of v.simplified.match(/\p{Script=Han}/gu) ?? [])
    level.set(c, Math.min(level.get(c) ?? 9, v.hsk_level));

// character → { other: rank }, lower is more alike
const alike = new Map([...level.keys()].map((c) => [c, new Map()]));
function link(a, b, rank) {
  if (a === b || !alike.has(a) || !alike.has(b)) return;
  for (const [x, y] of [[a, b], [b, a]])
    alike.get(x).set(y, Math.min(rank, alike.get(x).get(y) ?? rank));
}

for (const g of groups)
  for (const a of g) for (const b of g) link(a, b, 0);

const radicalOf = new Map(); // radical → how many of our characters use it
for (const c of level.keys()) {
  const r = dict.get(c)?.radical;
  radicalOf.set(r, (radicalOf.get(r) ?? 0) + 1);
}

const families = new Map(); // shared part + its place → characters
for (const c of level.keys()) {
  const d = dict.get(c);
  if (!d) continue;
  const [layout, ...parts] = d.decomposition;
  if (parts.length !== 2 || parts[0] === parts[1]) continue;
  parts.forEach((part, position) => {
    if (part === d.radical || radicalOf.get(part) >= COMMON_RADICAL) return;
    if ((strokes.get(part) ?? 0) < MIN_STROKES) return;
    const place = part + layout + position;
    if (!families.has(place)) families.set(place, []);
    families.get(place).push(c);
  });
}
for (const [place, members] of families) {
  if (members.length > MAX_FAMILY) continue;
  const [part, layout] = place;
  for (const a of members) {
    if (layout === "⿰") link(a, part, 2);
    for (const b of members) link(a, b, 1);
  }
}
for (const [a, b] of exclude) {
  alike.get(a)?.delete(b);
  alike.get(b)?.delete(a);
}

const out = {};
for (const c of [...level.keys()].sort()) {
  const best = [...alike.get(c)]
    .sort((x, y) => x[1] - y[1] || level.get(x[0]) - level.get(y[0]) || (x[0] < y[0] ? -1 : 1))
    .slice(0, MAX_PER_CHAR)
    .map(([ch]) => ch);
  if (best.length) out[c] = best.join("");
}
writeFileSync(data("lookalikes.json"), JSON.stringify(out, null, 0).replace(/","/g, '",\n"') + "\n");
const common = [...level].filter(([, l]) => l <= 3).map(([c]) => c);
console.log(
  `lookalikes: ${Object.keys(out).length} of ${level.size} characters; ` +
    `HSK 1-3: ${common.filter((c) => out[c]).length} of ${common.length}`,
);
