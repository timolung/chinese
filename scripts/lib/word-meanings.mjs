// What must hold for the meanings of a word (data/word-meanings.json) and its label, the few
// words that lists, hints and games show.

const MAX_LABEL = 28;
const JUNK = /\p{Script=Han}|[[\]{}]|:|variant of|\bpr\.|^\W*$|\(\s*\)/u;
export const plain = (g) => g.toLowerCase().replace(/\([^)]*\)/g, "").replace(/^(to be|to|a|an|the|be) /, "").trim() || g;

export function problems(word, label, meanings) {
  const out = [];
  const say = (what) => out.push(`${word}: ${what}`);
  if (!label || label.length > MAX_LABEL || JUNK.test(label)) say(`label "${label}"`);
  if (!meanings.length || meanings.length > 4) say(`${meanings.length} meanings`);
  // The same thing twice, in one meaning or in two.
  const seen = new Set();
  for (const g of meanings.flatMap((m) => m.en)) {
    if (JUNK.test(g)) say(`"${g}"`);
    const key = plain(g);
    if (seen.has(key)) say(`"${g}" twice`);
    seen.add(key);
  }
  const ids = meanings.flatMap((m) => m.s);
  if (new Set(ids).size < ids.length) say("a sentence under two meanings");
  return out;
}
