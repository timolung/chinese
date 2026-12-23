// How the site uses each character, and which CC-CEDICT entry of a
// character fits that use. Shared by build-char-gloss.mjs and
// build-char-readings.mjs.

import { cleanGlosses, pickEntry } from "./cedict.mjs";

const HAN = /\p{Script=Han}/u;
const letters = (p) => p.toLowerCase().replace(/[^\p{L}\p{M}]/gu, "");

// A vocab word's reading per character (银行 → ["yín", "háng"]), or null
// when the dictionary doesn't have the word with that pinyin.
export function wordSyllables(word, cedict) {
  const entry = cedict.get(word.simplified)?.find((e) => letters(e.pinyin) === letters(word.pinyin));
  return entry?.syllables.length === [...word.simplified].length ? entry.syllables : null;
}

// char → { readings[], breakdowns[], words[] }
export function characterUses(vocab, enrichment, cedict) {
  const uses = new Map();
  const usesOf = (c) => {
    if (!uses.has(c)) uses.set(c, { readings: [], breakdowns: [], words: [] });
    return uses.get(c);
  };
  for (const w of vocab) {
    const syllables = wordSyllables(w, cedict);
    [...w.simplified].forEach((c, i) => {
      if (!HAN.test(c)) return;
      usesOf(c).words.push(w.english.join("; "));
      if (syllables) usesOf(c).readings.push(syllables[i]);
    });
  }
  for (const b of Object.values(enrichment))
    for (const { glyph, gloss } of b.components ?? [])
      if ([...glyph].length === 1 && HAN.test(glyph)) {
        const use = usesOf(glyph);
        if (gloss) use.breakdowns.push(gloss);
      }
  return uses;
}

export function bestEntry(entries, { readings, breakdowns, words }) {
  const candidates = entries.flatMap((e) => {
    const english = glosses(e);
    if (english.length) return [{ ...e, english, real: true }];
    // Only "used in 垃圾": borrow the meaning its breakdown shows, as long
    // as this is how the character is read in our words.
    const borrowed = e.pinyin === commonest(readings) && commonest(breakdowns);
    return borrowed && e.english.some((g) => /^used in \p{Script=Han}/u.test(g))
      ? [{ ...e, english: [borrowed], real: false }]
      : [];
  });

  const share = (list, score) => (list.length ? list.reduce((n, x) => n + score(x), 0) / list.length : 0);
  const ranked = candidates.map((e) => {
    const own = new Set(e.english.flatMap(stems));
    const fits = (text) => stems(text).some((w) => own.has(w));
    const reading = share(readings, (r) => (r.toLowerCase() === e.pinyin.toLowerCase() ? 1 : 0));
    // A breakdown's first sense is the main one.
    const meaning = share(breakdowns, (g) => (fits(g.split(";")[0]) ? 1 : fits(g) ? 0.5 : 0));
    const inWords = share(words, (g) => (fits(g) ? 1 : 0));
    return { e, keys: [reading + meaning + inWords, reading, e.real ? 1 : 0] };
  });
  // Later keys only settle ties, and pickEntry settles what is left.
  let pool = ranked;
  for (let k = 0; k < 3; k++) {
    const max = Math.max(...pool.map((x) => x.keys[k]));
    pool = pool.filter((x) => x.keys[k] > max - 1e-9);
  }
  return pickEntry(pool.map((x) => x.e));
}

// Meanings worth showing: no surnames, cross-references or "Taiwan pr.".
export function glosses(e) {
  return cleanGlosses(e.english)
    .map((g) => g.replace(/^(\((bound form|literary|classical|archaic)\)\s*)+/i, "").replace(/\s*\[[^\]]*\]/g, "").replace(/\s*\(abbr\.[^)]*\)/gi, "").trim())
    .filter((g) => g && !/^(surname|variant of|old variant|used in|see |CL:|abbr|(also|Taiwan|ancient) pr\.)/i.test(g));
}

// Content words, crudely stemmed, for comparing two glosses.
function stems(gloss) {
  return gloss
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 1 && !/^(to|an|the|of|or|and|in|be|for|with|on|is|sth|sb|as|by|at|etc|used|bound|form)$/.test(w))
    .map((w) => w.replace(/(ing|ed|es|s|ly)$/, ""));
}

function commonest(list) {
  const counts = new Map();
  for (const x of list) counts.set(x, (counts.get(x) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}
