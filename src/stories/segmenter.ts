// Forward longest-match Chinese segmenter. Given a raw string and a
// dictionary of known headwords (union of vocab.json + CEDICT keys),
// returns an ordered list of {text, kind} tokens where `kind` is
// "word" for CJK/ASCII runs and "punct" for everything else.
//
// Longest-match is good enough for prose: scan forward, at each
// position try the longest slice up to `maxLen` that exists in the
// dictionary; if nothing matches, emit the single character. No
// backtracking, no probabilities. Sub-millisecond on a paragraph.

export type RawToken = { text: string; kind: "word" | "punct" };

export type Dict = {
  has: (word: string) => boolean;
  maxLen: number;
};

export function segment(text: string, dict: Dict): RawToken[] {
  const out: RawToken[] = [];
  const n = text.length;
  let i = 0;
  while (i < n) {
    const ch = text[i];
    if (!isWordChar(ch)) {
      out.push({ text: ch, kind: "punct" });
      i++;
      continue;
    }
    let matched = "";
    const limit = Math.min(dict.maxLen || 1, n - i);
    for (let L = limit; L >= 2; L--) {
      const slice = text.slice(i, i + L);
      if (dict.has(slice)) {
        matched = slice;
        break;
      }
    }
    if (!matched) matched = ch;
    out.push({ text: matched, kind: "word" });
    i += matched.length;
  }
  return out;
}

function isWordChar(ch: string): boolean {
  const cp = ch.codePointAt(0);
  if (cp === undefined) return false;
  // CJK Unified Ideographs
  if (cp >= 0x4e00 && cp <= 0x9fff) return true;
  // CJK Extension A
  if (cp >= 0x3400 && cp <= 0x4dbf) return true;
  // ASCII letters/digits (rare in stories but safe)
  if ((cp >= 0x30 && cp <= 0x39) || (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a))
    return true;
  return false;
}
