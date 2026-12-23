// Pinyin for each word of a sentence. Sentences carry one syllable per
// character ("bié zǒu zài děng"), so walk both together. A 儿 suffix may be
// folded into the syllable before it ("diǎnr").

const HAN = /\p{Script=Han}/u;

// null when the two don't line up.
export function tokenPinyin(tok: string[], py: string): string[] | null {
  const syllables = py.split(/\s+/).filter((s) => /\p{L}/u.test(s));
  let i = 0;
  const out = tok.map((t) => {
    const parts: string[] = [];
    for (const ch of t) {
      if (!HAN.test(ch)) continue;
      const prev = syllables[i - 1];
      const next = syllables[i];
      if (ch === "儿" && prev && /[^e]r\P{L}*$/iu.test(prev) && !/^(r|[eéěè]r)\P{L}*$/iu.test(next ?? ""))
        continue;
      parts.push(next ?? "");
      i++;
    }
    return parts.join("").replace(/[^\p{L}\p{M}'’]/gu, "").toLowerCase();
  });
  return i === syllables.length ? out : null;
}
