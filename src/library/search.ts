import type { Vocab } from "../data/types";

export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[‘’′]/g, "'")
    .replace(/[“”″]/g, '"')
    .toLowerCase();
}

export function stripSpaces(s: string): string {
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

type Needle = { compact: string; english: string };
export const needleOf = (q: string): Needle => ({
  compact: stripSpaces(normalize(q)),
  english: normalize(q).trim(),
});

export const scoreQuery = (v: Vocab, q: string): number =>
  scoreFields(
    {
      simplified: normalize(v.simplified),
      pinyin: stripSpaces(normalize(v.pinyin)),
      english: v.english.map(normalize),
    },
    needleOf(q),
  );

// `fields`: normalized, and the pinyin without spaces.
export function scoreFields(
  fields: { simplified: string; pinyin: string; english: string[] },
  needle: Needle,
): number {
  if (!needle.compact) return 1;
  let best = Math.max(
    fullFieldScore(fields.simplified, needle.compact),
    fullFieldScore(fields.pinyin, needle.compact),
  );
  const singleWord = !/\s/.test(needle.english);
  for (const field of fields.english) {
    if (!field.includes(needle.english)) continue;
    best = Math.max(best, fullFieldScore(field, needle.english));
    if (singleWord) {
      for (const tok of field.split(WORD_SEP)) {
        best = Math.max(best, tokenScore(tok, needle.english));
      }
    }
  }
  return best;
}
