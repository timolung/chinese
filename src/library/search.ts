import type { Vocab } from "../data/types";

function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[‘’′]/g, "'")
    .replace(/[“”″]/g, '"')
    .toLowerCase();
}

function stripSpaces(s: string): string {
  return s.replace(/\s+/g, "");
}

const WORD_SEP = /[^\p{L}\p{N}]+/u;

// 4 = whole field exact, 3 = token exact, 2 = prefix, 1 = substring.
function fullFieldScore(field: string, needle: string): number {
  if (!field || !needle) return 0;
  if (field === needle) return 4;
  if (field.startsWith(needle)) return 2;
  if (field.includes(needle)) return 1;
  return 0;
}

function tokenScore(tok: string, needle: string): number {
  if (!tok || !needle) return 0;
  if (tok === needle) return 3;
  if (tok.startsWith(needle)) return 2;
  return 0;
}

export function scoreQuery(v: Vocab, q: string): number {
  const compactNeedle = stripSpaces(normalize(q));
  if (!compactNeedle) return 1;
  const englishNeedle = normalize(q).trim();
  let best = 0;
  best = Math.max(best, fullFieldScore(normalize(v.simplified), compactNeedle));
  best = Math.max(
    best,
    fullFieldScore(stripSpaces(normalize(v.pinyin)), compactNeedle),
  );
  const singleWord = !/\s/.test(englishNeedle);
  for (const e of v.english) {
    const field = normalize(e);
    best = Math.max(best, fullFieldScore(field, englishNeedle));
    if (singleWord) {
      for (const tok of field.split(WORD_SEP)) {
        best = Math.max(best, tokenScore(tok, englishNeedle));
      }
    }
  }
  return best;
}

export function matchesQuery(v: Vocab, q: string): boolean {
  return scoreQuery(v, q) > 0;
}
